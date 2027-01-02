// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Phase 0 / hybrid account identity: email binding + email-code password reset.
 *
 * The stock Fluxer account identity model makes users choose between "email" and
 * "username" instances. On ReOverChat instances we run in username mode but still
 * want optional email binding (for login, password reset and account recovery).
 *
 * Everything lives in this feature module on purpose: it does not relax the
 * account identity guards that protect the stock email-mode endpoints, it adds
 * a parallel set of routes that work in every identity mode.
 */

import type {ApiContext} from '@app/api/ApiContext';
import {
	assertEmailSendAllowed,
	budgetEnvFor,
	recordAccountCodeFailure,
	recordEmailSend,
} from '@app/api/auth/AccountBudgets';
import {generateCode, generateOpaqueToken, hashCode, normalizeEmailKey, sha256Hex} from '@app/api/auth/AccountCodes';
import {applyPasswordReset, isPasswordPwned} from '@app/api/auth/AuthPassword';
import {assertInstanceAcceptsEmailDomain} from '@app/api/auth/AuthRegistration';
import * as AuthUtility from '@app/api/auth/AuthUtility';
import {assertEmailNotBlocklisted, assertMailHostsNotBlocklisted} from '@app/api/auth/EmailBlocklist';
import {checkEmailCode, storeEmailCode} from '@app/api/auth/EmailCodeStore';
import {createUserID} from '@app/api/BrandedTypes';
import {Logger} from '@app/api/Logger';
import {getInstanceConfigRepository} from '@app/api/middleware/ServiceSingletons';
import type {User} from '@app/api/models/User';
import {findPersonByLoginHandle, parseLoginHandle} from '@app/api/user/UniqueUsernames';
import {mapUserToPartialResponse, mapUserToPrivateResponse} from '@app/api/user/UserMappers';
import {createRateLimitError} from '@app/api/utils/RateLimitUtils';
import {EmailDeliveryStates} from '@fluxer/constants/src/AccountConfigConstants';
import {ValidationErrorCodes} from '@fluxer/constants/src/ValidationErrorCodes';
import {EmailCodeResendCooldownError} from '@fluxer/errors/src/domains/auth/EmailCodeResendCooldownError';
import {EmailDeliveryOffError} from '@fluxer/errors/src/domains/auth/EmailDeliveryOffError';
import {InvalidSignInCodeError} from '@fluxer/errors/src/domains/auth/InvalidSignInCodeError';
import {SignInCodeExpiredError} from '@fluxer/errors/src/domains/auth/SignInCodeExpiredError';
import {UnknownSignInTicketError} from '@fluxer/errors/src/domains/auth/UnknownSignInTicketError';
import {InputValidationError} from '@fluxer/errors/src/domains/core/InputValidationError';
import {ServiceUnavailableError} from '@fluxer/errors/src/domains/core/ServiceUnavailableError';
import {getSameIpDecisionKey} from '@fluxer/ip_utils/src/IpAddress';
import type {
	EmailBindStartRequest,
	EmailBindStartResponse,
	EmailBindVerifyRequest,
	EmailBindVerifyResponse,
	EmailPasswordResetCompleteRequest,
	EmailPasswordResetStartRequest,
	EmailPasswordResetStartResponse,
} from '@fluxer/schema/src/domains/auth/AccountEmailBindingSchemas';
import type {AuthLoginResponse} from '@fluxer/schema/src/domains/auth/AuthSchemas';
import {ms, seconds} from 'itty-time';

export const EMAIL_BIND_CODE_TTL_SECONDS = seconds('10 minutes');
export const EMAIL_PASSWORD_RESET_CODE_TTL_SECONDS = seconds('10 minutes');
const RESEND_COOLDOWN_SECONDS = 30;

const EMAIL_BIND_SCOPE = 'email_bind';
const EMAIL_PASSWORD_RESET_SCOPE = 'password_reset_email';

interface EmailBindCodeRecord {
	code_hash: string;
	user_id: string;
	email_lower: string;
}

interface EmailPasswordResetCodeRecord {
	code_hash: string;
	user_id: string;
	email_lower: string;
}

function bindTicketKey(ticket: string): string {
	return `account_email:bind:${sha256Hex(ticket)}`;
}

function resetTicketKey(ticket: string): string {
	return `account_email:password_reset:${sha256Hex(ticket)}`;
}

function cooldownKey(scope: string, userId: string): string {
	return `account_email:cooldown:${scope}:${userId}`;
}

async function enforceSendCooldown(ctx: ApiContext, key: string): Promise<Date> {
	const stored = await ctx.services.kv.get(key);
	const now = Date.now();
	const availableAt = now + RESEND_COOLDOWN_SECONDS * 1000;
	if (stored !== null) {
		const next = Number.parseInt(stored, 10);
		if (Number.isFinite(next) && next > now) {
			throw new EmailCodeResendCooldownError(Math.max(1, Math.ceil((next - now) / 1000)));
		}
	}
	await ctx.services.kv.setex(key, RESEND_COOLDOWN_SECONDS + 1, String(availableAt));
	return new Date(availableAt);
}

async function assertEmailDeliveryAvailable(): Promise<void> {
	const deliveryState = await getInstanceConfigRepository().getEmailDeliveryState();
	if (deliveryState !== EmailDeliveryStates.ON) {
		Logger.warn({deliveryState}, 'Email delivery is not enabled; refusing to start an account email flow');
		throw new EmailDeliveryOffError();
	}
}

type AccountEmailCodeTemplate = 'email_bind_code' | 'password_reset_code';

interface DeliverAccountCodeParams {
	template: AccountEmailCodeTemplate;
	email: string;
	code: string;
	expiresAt: Date;
	locale: string | null;
	purpose: 'email_bind' | 'password_reset';
	ticketKey: string;
	cooldownKey: string;
}

async function deliverAccountCodeEmail(ctx: ApiContext, params: DeliverAccountCodeParams): Promise<void> {
	const outcome = await ctx.services.email.sendWithResult(
		params.template,
		params.email,
		{code: params.code, expiresAt: params.expiresAt},
		params.locale,
	);
	if (outcome.status === 'sent') return;
	const failureDetails = {
		template: params.template,
		purpose: params.purpose,
		status: outcome.status,
		...(outcome.status === 'failed'
			? {replyCode: outcome.replyCode, errorCode: outcome.errorCode, relay: outcome.relay}
			: {}),
	};
	if (outcome.status === 'disabled') {
		Logger.error(failureDetails, 'Email delivery is disabled; account code email was not sent');
	} else {
		Logger.error(failureDetails, 'Failed to send account code email');
	}
	try {
		await ctx.services.cache.delete(params.ticketKey);
		await ctx.services.kv.del(params.cooldownKey);
	} catch (cleanupError) {
		Logger.warn({error: cleanupError}, 'Could not clean up account email code after a failed send');
	}
	if (outcome.status === 'disabled') throw new EmailDeliveryOffError();
	throw new ServiceUnavailableError();
}

function assertEmailFieldUsable(email: string): string {
	const trimmed = email.trim();
	if (trimmed.length === 0) {
		throw InputValidationError.fromCode('email', ValidationErrorCodes.EMAIL_IS_REQUIRED);
	}
	return trimmed;
}

async function assertEmailDeliverable(ctx: ApiContext, email: string): Promise<void> {
	await assertEmailNotBlocklisted(email, 'email');
	await assertInstanceAcceptsEmailDomain(email, 'email');
	const hasValidDns = await ctx.services.emailDnsValidation.hasValidDnsRecords(email);
	if (!hasValidDns) {
		throw InputValidationError.fromCode('email', ValidationErrorCodes.EMAIL_DOMAIN_CANNOT_RECEIVE_MAIL);
	}
	await assertMailHostsNotBlocklisted(email, 'email', ctx.services.emailDnsValidation);
}

async function assertEmailNotTakenByOther(ctx: ApiContext, emailLower: string, userId: User['id']): Promise<void> {
	const owner = await ctx.services.users.findByEmail(emailLower);
	if (owner && owner.id !== userId) {
		throw InputValidationError.fromCode('email', ValidationErrorCodes.EMAIL_ALREADY_IN_USE);
	}
}

export interface StartEmailBindParams {
	user: User;
	data: EmailBindStartRequest;
	request: Request;
	clientIp: string;
}

export async function startEmailBind(ctx: ApiContext, params: StartEmailBindParams): Promise<EmailBindStartResponse> {
	const {user, data, request, clientIp} = params;
	AuthUtility.assertNonBotUser(ctx, user);
	await assertEmailDeliveryAvailable();
	const email = assertEmailFieldUsable(data.email);
	const emailLower = email.toLowerCase();
	await assertEmailNotTakenByOther(ctx, emailLower, user.id);
	await assertEmailDeliverable(ctx, email);

	const sendCooldownKey = cooldownKey('bind', user.id.toString());
	const resendAvailableAt = await enforceSendCooldown(ctx, sendCooldownKey);
	const emailKey = normalizeEmailKey(email);
	const budget = budgetEnvFor(ctx.services, request);
	await assertEmailSendAllowed(budget, {emailKey, requester: 'known', clientIp, userId: user.id.toString()});

	const ticket = generateOpaqueToken();
	const code = generateCode();
	const now = Date.now();
	const expiresAt = new Date(now + EMAIL_BIND_CODE_TTL_SECONDS * 1000);
	const ticketKey = bindTicketKey(ticket);
	await storeEmailCode<EmailBindCodeRecord>(ctx, {
		key: ticketKey,
		record: {code_hash: hashCode(code, EMAIL_BIND_SCOPE), user_id: user.id.toString(), email_lower: emailLower},
		ttlSeconds: EMAIL_BIND_CODE_TTL_SECONDS,
	});
	await deliverAccountCodeEmail(ctx, {
		template: 'email_bind_code',
		email,
		code,
		expiresAt,
		locale: user.locale,
		purpose: 'email_bind',
		ticketKey,
		cooldownKey: sendCooldownKey,
	});
	await recordEmailSend(budget, {emailKey, requester: 'known'});
	return {
		ticket,
		email,
		code_expires_at: expiresAt.toISOString(),
		resend_available_at: resendAvailableAt.toISOString(),
	};
}

export interface VerifyEmailBindParams {
	user: User;
	data: EmailBindVerifyRequest;
	request: Request;
}

export async function verifyEmailBind(
	ctx: ApiContext,
	params: VerifyEmailBindParams,
): Promise<EmailBindVerifyResponse> {
	const {user, data, request} = params;
	AuthUtility.assertNonBotUser(ctx, user);
	const check = await checkEmailCode<EmailBindCodeRecord>(ctx, {
		key: bindTicketKey(data.ticket),
		code: data.code,
		scope: EMAIL_BIND_SCOPE,
		ttlSeconds: EMAIL_BIND_CODE_TTL_SECONDS,
		accepts: (record) => record.user_id === user.id.toString(),
	});
	if (check.kind === 'missing') throw new UnknownSignInTicketError();
	if (check.kind === 'exhausted') throw new SignInCodeExpiredError();
	if (check.kind === 'wrong') {
		await recordAccountCodeFailure(budgetEnvFor(ctx.services, request), user.id.toString());
		throw new InvalidSignInCodeError();
	}
	const {record} = check;
	await assertEmailNotTakenByOther(ctx, record.email_lower, user.id);
	const updated = await ctx.services.users.patchCredentials(user, {
		email: record.email_lower,
		email_verified: true,
		email_bounced: false,
	});
	await ctx.services.gateway.dispatchPresence({
		userId: updated.id,
		event: 'USER_UPDATE',
		data: mapUserToPrivateResponse(updated),
	});
	return {email: updated.email ?? record.email_lower, email_verified: true};
}

async function findUserByIdentifier(ctx: ApiContext, identifier: string): Promise<User | null> {
	const trimmed = identifier.trim();
	const {users} = ctx.services;
	const handle = parseLoginHandle(trimmed);
	if (handle) {
		const byHandle = await findPersonByLoginHandle(users, handle);
		if (byHandle) return byHandle;
	}
	if (trimmed.includes('@')) {
		return await users.findByEmail(trimmed);
	}
	return null;
}

export interface StartEmailPasswordResetParams {
	data: EmailPasswordResetStartRequest;
	request: Request;
	clientIp: string;
}

export async function startEmailPasswordReset(
	ctx: ApiContext,
	params: StartEmailPasswordResetParams,
): Promise<EmailPasswordResetStartResponse> {
	const {data, request, clientIp} = params;
	const identifier = data.login.trim();
	await assertEmailDeliveryAvailable();
	const {rateLimit} = ctx.services;

	const ipLimit = await rateLimit.checkLimit({
		identifier: `password_reset:email:ip:${getSameIpDecisionKey(clientIp) ?? clientIp}`,
		maxAttempts: 20,
		windowMs: ms('30 minutes'),
	});
	if (!ipLimit.allowed) throw createRateLimitError(ipLimit);
	const identifierLimit = await rateLimit.checkLimit({
		identifier: `password_reset:email:id:${identifier.toLowerCase()}`,
		maxAttempts: 5,
		windowMs: ms('30 minutes'),
	});
	if (!identifierLimit.allowed) throw createRateLimitError(identifierLimit);

	const user = await findUserByIdentifier(ctx, identifier);
	const expiresAt = new Date(Date.now() + EMAIL_PASSWORD_RESET_CODE_TTL_SECONDS * 1000);
	const resendAvailableAt = new Date(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
	const canSend = user !== null && !user.isBot && user.email !== null && user.emailVerified;
	if (!canSend) {
		// Do not reveal whether the identifier belongs to an account or whether
		// that account has a verified email. The ticket is random and will
		// never verify.
		return {
			ticket: generateOpaqueToken(),
			email: identifier.includes('@') ? identifier : 'unknown@invalid.local',
			code_expires_at: expiresAt.toISOString(),
			resend_available_at: resendAvailableAt.toISOString(),
		};
	}

	const email = user.email!;
	const emailLower = email.trim().toLowerCase();
	const sendCooldownKey = cooldownKey('password_reset', user.id.toString());
	const availableAt = await enforceSendCooldown(ctx, sendCooldownKey);
	const emailKey = normalizeEmailKey(emailLower);
	const budget = budgetEnvFor(ctx.services, request);
	const requester = 'unknown';
	await assertEmailSendAllowed(budget, {emailKey, requester, clientIp, userId: user.id.toString()});

	const ticket = generateOpaqueToken();
	const code = generateCode();
	const ticketKey = resetTicketKey(ticket);
	const codeExpiresAt = new Date(Date.now() + EMAIL_PASSWORD_RESET_CODE_TTL_SECONDS * 1000);
	await storeEmailCode<EmailPasswordResetCodeRecord>(ctx, {
		key: ticketKey,
		record: {
			code_hash: hashCode(code, EMAIL_PASSWORD_RESET_SCOPE),
			user_id: user.id.toString(),
			email_lower: emailLower,
		},
		ttlSeconds: EMAIL_PASSWORD_RESET_CODE_TTL_SECONDS,
	});
	await deliverAccountCodeEmail(ctx, {
		template: 'password_reset_code',
		email,
		code,
		expiresAt: codeExpiresAt,
		locale: user.locale,
		purpose: 'password_reset',
		ticketKey,
		cooldownKey: sendCooldownKey,
	});
	await recordEmailSend(budget, {emailKey, requester});
	return {
		ticket,
		email,
		code_expires_at: codeExpiresAt.toISOString(),
		resend_available_at: availableAt.toISOString(),
	};
}

export interface CompleteEmailPasswordResetParams {
	data: EmailPasswordResetCompleteRequest;
	request: Request;
}

export async function completeEmailPasswordReset(
	ctx: ApiContext,
	params: CompleteEmailPasswordResetParams,
): Promise<AuthLoginResponse> {
	const {data, request} = params;
	const {users} = ctx.services;
	const check = await checkEmailCode<EmailPasswordResetCodeRecord>(ctx, {
		key: resetTicketKey(data.ticket),
		code: data.code,
		scope: EMAIL_PASSWORD_RESET_SCOPE,
		ttlSeconds: EMAIL_PASSWORD_RESET_CODE_TTL_SECONDS,
	});
	if (check.kind === 'missing') throw new UnknownSignInTicketError();
	if (check.kind === 'exhausted') throw new SignInCodeExpiredError();
	if (check.kind === 'wrong') {
		await recordAccountCodeFailure(budgetEnvFor(ctx.services, request), check.record.user_id);
		throw new InvalidSignInCodeError();
	}
	const {record} = check;
	const user = await users.findUnique(createUserID(BigInt(record.user_id)));
	if (!user || !user.email || user.email.trim().toLowerCase() !== record.email_lower || !user.emailVerified) {
		throw new UnknownSignInTicketError();
	}
	AuthUtility.assertNonBotUser(ctx, user);
	if (await isPasswordPwned(ctx, data.password)) {
		throw InputValidationError.fromCode('password', ValidationErrorCodes.PASSWORD_IS_TOO_COMMON);
	}
	const currentUser = await AuthUtility.assertSignInAllowed(ctx, user);
	const resetResult = await applyPasswordReset(ctx, {
		user: currentUser,
		password: data.password,
		request,
		afterPasswordSet: async () => {
			// Password reset tokens are single-purpose and are always cleared.
			// The recovery kit stays in place: email reset and recovery kit are
			// two independent ways back in and must not disable each other.
			await users.deleteAllPasswordResetTokens(currentUser.id);
		},
	});
	if ('mfa' in resetResult) return resetResult;
	const refreshed = await users.findUniqueAssert(currentUser.id);
	return {
		user_id: resetResult.user_id,
		token: resetResult.token,
		user: mapUserToPartialResponse(refreshed),
	};
}

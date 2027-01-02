// SPDX-License-Identifier: AGPL-3.0-or-later

import {
	clearTestEmails,
	createAuthHarness,
	createUniqueEmail,
	createUniqueUsername,
	findLastTestEmail,
	type LoginSuccessResponse,
	listTestEmails,
} from '@app/api/auth/tests/AuthTestUtils';
import {getConfig} from '@app/api/Config';
import {getInstanceConfigRepository} from '@app/api/middleware/ServiceSingletons';
import type {ApiTestHarness} from '@app/api/test/ApiTestHarness';
import {createBuilder, createBuilderWithoutAuth} from '@app/api/test/TestRequestBuilder';
import {AccountIdentityModes} from '@fluxer/constants/src/AccountIdentityConstants';
import {APIErrorCodes} from '@fluxer/constants/src/ApiErrorCodes';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, it} from 'vitest';

interface RegisteredAccount {
	user_id: string;
	token: string;
}

interface TicketResponse {
	ticket: string;
	email: string;
	code_expires_at: string;
	resend_available_at: string;
}

const INITIAL_PASSWORD = 'a-strong-password';
const NEW_PASSWORD = 'another-strong-password';

function wrongCodeFor(code: string): string {
	return code === '000000' ? '111111' : '000000';
}

describe('Hybrid account identity (username instances): email binding and email-code password reset', () => {
	let harness: ApiTestHarness;
	let originalSelfHosted: boolean;

	beforeAll(async () => {
		harness = await createAuthHarness();
	});

	beforeEach(async () => {
		await harness.reset();
		await clearTestEmails(harness);
		originalSelfHosted = getConfig().instance.selfHosted;
		getConfig().instance.selfHosted = true;
		const repository = getInstanceConfigRepository();
		await repository.setInstanceIntegrationsConfig({
			email: {
				enabled: true,
				provider: 'smtp',
				from_email: 'noreply@example.com',
				smtp: {host: 'smtp.example.com', port: 587, username: 'mailer', password: 'mailer-password'},
			},
		});
		await repository.setAccountIdentityMode(AccountIdentityModes.USERNAME, 'setup');
		await repository.setAppPublicConfig({setup: {configured: true}});
	});

	afterEach(() => {
		getConfig().instance.selfHosted = originalSelfHosted;
	});

	afterAll(async () => {
		await harness?.shutdown();
	});

	async function registerUsernameAccount(): Promise<{
		username: string;
		password: string;
		userId: string;
		token: string;
	}> {
		const username = createUniqueUsername('hybrid');
		const registration = await createBuilderWithoutAuth<RegisteredAccount>(harness)
			.post('/auth/register')
			.body({
				username,
				password: INITIAL_PASSWORD,
				global_name: 'Hybrid Tester',
				date_of_birth: '1990-01-01',
				consent: true,
			})
			.execute();
		return {username, password: INITIAL_PASSWORD, userId: registration.user_id, token: registration.token};
	}

	async function bindEmail(account: {token: string}, email: string): Promise<void> {
		const started = await createBuilder<TicketResponse>(harness, account.token)
			.post('/users/@me/email-bind/start')
			.body({email})
			.execute();
		const emails = await listTestEmails(harness, {recipient: email});
		const codeEmail = findLastTestEmail(emails, 'email_bind_code');
		const code = codeEmail?.metadata?.code;
		if (!code) throw new Error('Expected an email verification code');
		await createBuilder(harness, account.token)
			.post('/users/@me/email-bind/verify')
			.body({ticket: started.ticket, code})
			.execute();
	}

	it('lets an account without a verified email sign in with its username from a new IP', async () => {
		const account = await registerUsernameAccount();
		const login = await createBuilderWithoutAuth<LoginSuccessResponse>(harness)
			.post('/auth/login')
			.header('x-forwarded-for', '203.0.113.77')
			.body({login: account.username, password: account.password})
			.execute();
		expect(login.token.length).toBeGreaterThan(0);
	});

	it('binds a verified email and then accepts it as a sign-in identifier', async () => {
		const account = await registerUsernameAccount();
		const email = createUniqueEmail('bind');

		const initialMe = await createBuilder<{email: string | null}>(harness, account.token).get('/users/@me').execute();
		expect(initialMe.email).toBeNull();

		const started = await createBuilder<TicketResponse>(harness, account.token)
			.post('/users/@me/email-bind/start')
			.body({email})
			.execute();
		expect(started.ticket.length).toBeGreaterThan(0);
		expect(started.email).toBe(email);

		// Email sign-in must be refused until the address is verified.
		await createBuilderWithoutAuth(harness)
			.post('/auth/login')
			.body({login: email, password: account.password})
			.expect(400)
			.execute();

		const emails = await listTestEmails(harness, {recipient: email});
		const codeEmail = findLastTestEmail(emails, 'email_bind_code');
		const code = codeEmail?.metadata?.code;
		expect(code).toBeDefined();

		await createBuilder(harness, account.token)
			.post('/users/@me/email-bind/verify')
			.body({ticket: started.ticket, code: wrongCodeFor(code!)})
			.expect(400, APIErrorCodes.INVALID_SIGN_IN_CODE)
			.execute();

		const verified = await createBuilder<{email: string; email_verified: boolean}>(harness, account.token)
			.post('/users/@me/email-bind/verify')
			.body({ticket: started.ticket, code})
			.execute();
		expect(verified).toEqual({email, email_verified: true});

		const me = await createBuilder<{email: string | null; verified: boolean}>(harness, account.token)
			.get('/users/@me')
			.execute();
		expect(me.email).toBe(email);
		expect(me.verified).toBe(true);

		// Username sign-in still works, and the verified email now works too.
		const byUsername = await createBuilderWithoutAuth<LoginSuccessResponse>(harness)
			.post('/auth/login')
			.body({login: account.username, password: account.password})
			.execute();
		expect(byUsername.token.length).toBeGreaterThan(0);
		const byEmail = await createBuilderWithoutAuth<LoginSuccessResponse>(harness)
			.post('/auth/login')
			.body({login: email, password: account.password})
			.execute();
		expect(byEmail.token.length).toBeGreaterThan(0);
	});

	it('resets the password with an email code, revokes existing sessions and keeps the recovery kit', async () => {
		const account = await registerUsernameAccount();
		const email = createUniqueEmail('reset');
		await bindEmail(account, email);
		await createBuilder(harness, account.token)
			.post('/users/@me/recovery-kit')
			.body({password: account.password})
			.expect(200)
			.execute();

		const started = await createBuilderWithoutAuth<TicketResponse>(harness)
			.post('/users/@me/password-reset/email/start')
			.body({login: account.username})
			.execute();
		expect(started.email).toBe(email);

		const emails = await listTestEmails(harness, {recipient: email});
		const codeEmail = findLastTestEmail(emails, 'password_reset_code');
		const code = codeEmail?.metadata?.code;
		expect(code).toBeDefined();

		await createBuilderWithoutAuth(harness)
			.post('/users/@me/password-reset/email/complete')
			.body({ticket: started.ticket, code: wrongCodeFor(code!), password: NEW_PASSWORD})
			.expect(400, APIErrorCodes.INVALID_SIGN_IN_CODE)
			.execute();

		const completed = await createBuilderWithoutAuth<LoginSuccessResponse>(harness)
			.post('/users/@me/password-reset/email/complete')
			.body({ticket: started.ticket, code, password: NEW_PASSWORD})
			.execute();
		expect(completed.token.length).toBeGreaterThan(0);

		// Existing sessions are revoked and the old password no longer works.
		await createBuilder(harness, account.token).get('/users/@me').expect(401).execute();
		await createBuilderWithoutAuth(harness)
			.post('/auth/login')
			.body({login: account.username, password: INITIAL_PASSWORD})
			.expect(400)
			.execute();

		// Replaying the consumed code is refused.
		await createBuilderWithoutAuth(harness)
			.post('/users/@me/password-reset/email/complete')
			.body({ticket: started.ticket, code, password: NEW_PASSWORD})
			.expect(400, APIErrorCodes.UNKNOWN_SIGN_IN_TICKET)
			.execute();

		const login = await createBuilderWithoutAuth<LoginSuccessResponse>(harness)
			.post('/auth/login')
			.body({login: email, password: NEW_PASSWORD})
			.execute();
		expect(login.token.length).toBeGreaterThan(0);

		// Email reset and recovery kit are independent backups and must both stay usable.
		const kitAfterReset = await createBuilder<{has_recovery_kit: boolean}>(harness, login.token)
			.get('/users/@me/recovery-kit')
			.execute();
		expect(kitAfterReset.has_recovery_kit).toBe(true);
	});

	it('sends nothing and issues an unverifiable ticket for accounts without a verified email', async () => {
		const account = await registerUsernameAccount();
		const started = await createBuilderWithoutAuth<TicketResponse>(harness)
			.post('/users/@me/password-reset/email/start')
			.body({login: account.username})
			.execute();
		expect(started.ticket.length).toBeGreaterThan(0);
		expect(await listTestEmails(harness)).toHaveLength(0);

		await createBuilderWithoutAuth(harness)
			.post('/users/@me/password-reset/email/complete')
			.body({ticket: started.ticket, code: '123456', password: NEW_PASSWORD})
			.expect(400, APIErrorCodes.UNKNOWN_SIGN_IN_TICKET)
			.execute();
	});

	it('refuses to bind an email that already belongs to another account and requires login', async () => {
		const first = await registerUsernameAccount();
		const second = await registerUsernameAccount();
		const email = createUniqueEmail('taken');
		await bindEmail(first, email);

		await createBuilderWithoutAuth(harness)
			.post('/users/@me/email-bind/start')
			.body({email: createUniqueEmail('anon')})
			.expect(401)
			.execute();

		await createBuilder(harness, second.token)
			.post('/users/@me/email-bind/start')
			.body({email})
			.expect(400, APIErrorCodes.INVALID_FORM_BODY)
			.execute();
	});
});

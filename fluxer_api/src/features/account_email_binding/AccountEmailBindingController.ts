// SPDX-License-Identifier: AGPL-3.0-or-later

import {DefaultUserOnly, LoginRequired} from '@app/api/middleware/AuthMiddleware';
import {RateLimitMiddleware} from '@app/api/middleware/RateLimitMiddleware';
import {OpenAPI} from '@app/api/middleware/ResponseTypeMiddleware';
import {RateLimitConfigs} from '@app/api/RateLimitConfig';
import type {HonoApp} from '@app/api/types/HonoEnv';
import {requireConfiguredClientIp} from '@app/api/utils/RequestClientIp';
import {Validator} from '@app/api/Validator';
import {
	completeEmailPasswordReset,
	startEmailBind,
	startEmailPasswordReset,
	verifyEmailBind,
} from '@app/features/account_email_binding/AccountEmailBindingService';
import {
	EmailBindStartRequest,
	EmailBindStartResponse,
	EmailBindVerifyRequest,
	EmailBindVerifyResponse,
	EmailPasswordResetCompleteRequest,
	EmailPasswordResetStartRequest,
	EmailPasswordResetStartResponse,
} from '@fluxer/schema/src/domains/auth/AccountEmailBindingSchemas';
import {AuthLoginResponse} from '@fluxer/schema/src/domains/auth/AuthSchemas';

export function AccountEmailBindingController(app: HonoApp) {
	app.post(
		'/users/@me/email-bind/start',
		RateLimitMiddleware(RateLimitConfigs.USER_EMAIL_BIND_START),
		LoginRequired,
		DefaultUserOnly,
		Validator('json', EmailBindStartRequest),
		OpenAPI({
			operationId: 'start_email_bind',
			summary: 'Start email binding',
			requestSchema: EmailBindStartRequest,
			responseSchema: EmailBindStartResponse,
			statusCode: 200,
			security: ['bearerToken', 'sessionToken'],
			tags: ['Users'],
			description: 'Sends a verification code to an email address to bind it to the current account.',
		}),
		async (ctx) => {
			const apiContext = ctx.get('apiContext');
			const request = ctx.req.raw;
			const result = await startEmailBind(apiContext, {
				user: ctx.get('user'),
				data: ctx.req.valid('json'),
				request,
				clientIp: requireConfiguredClientIp(request, apiContext.services.config.proxy),
			});
			return ctx.json(result);
		},
	);
	app.post(
		'/users/@me/email-bind/verify',
		RateLimitMiddleware(RateLimitConfigs.USER_EMAIL_BIND_VERIFY),
		LoginRequired,
		DefaultUserOnly,
		Validator('json', EmailBindVerifyRequest),
		OpenAPI({
			operationId: 'verify_email_bind',
			summary: 'Verify email binding',
			requestSchema: EmailBindVerifyRequest,
			responseSchema: EmailBindVerifyResponse,
			statusCode: 200,
			security: ['bearerToken', 'sessionToken'],
			tags: ['Users'],
			description: 'Confirms the verification code and binds the email address to the current account.',
		}),
		async (ctx) => {
			const result = await verifyEmailBind(ctx.get('apiContext'), {
				user: ctx.get('user'),
				data: ctx.req.valid('json'),
				request: ctx.req.raw,
			});
			return ctx.json(result);
		},
	);
	app.post(
		'/users/@me/password-reset/email/start',
		RateLimitMiddleware(RateLimitConfigs.AUTH_PASSWORD_RESET_EMAIL_START),
		Validator('json', EmailPasswordResetStartRequest),
		OpenAPI({
			operationId: 'start_email_password_reset',
			summary: 'Start password reset by email code',
			requestSchema: EmailPasswordResetStartRequest,
			responseSchema: EmailPasswordResetStartResponse,
			statusCode: 200,
			security: [],
			tags: ['Auth'],
			description:
				'Sends a password reset verification code to the verified email address bound to the account. Works on username and email instances.',
		}),
		async (ctx) => {
			const apiContext = ctx.get('apiContext');
			const request = ctx.req.raw;
			const result = await startEmailPasswordReset(apiContext, {
				data: ctx.req.valid('json'),
				request,
				clientIp: requireConfiguredClientIp(request, apiContext.services.config.proxy),
			});
			return ctx.json(result);
		},
	);
	app.post(
		'/users/@me/password-reset/email/complete',
		RateLimitMiddleware(RateLimitConfigs.AUTH_PASSWORD_RESET_EMAIL_COMPLETE),
		Validator('json', EmailPasswordResetCompleteRequest),
		OpenAPI({
			operationId: 'complete_email_password_reset',
			summary: 'Complete password reset by email code',
			requestSchema: EmailPasswordResetCompleteRequest,
			responseSchema: AuthLoginResponse,
			statusCode: 200,
			security: [],
			tags: ['Auth'],
			description: 'Sets a new password using the code from the email password reset flow.',
		}),
		async (ctx) => {
			const result = await completeEmailPasswordReset(ctx.get('apiContext'), {
				data: ctx.req.valid('json'),
				request: ctx.req.raw,
			});
			return ctx.json(result);
		},
	);
}

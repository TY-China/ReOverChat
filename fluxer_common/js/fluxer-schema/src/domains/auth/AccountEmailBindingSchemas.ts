// SPDX-License-Identifier: AGPL-3.0-or-later

import {createStringType} from '@fluxer/schema/src/primitives/SchemaPrimitives';
import {EmailType, PasswordType} from '@fluxer/schema/src/primitives/UserValidators';
import {z} from 'zod';

const SixDigitCodeType = createStringType(6, 6).refine((value) => /^\d{6}$/.test(value), 'Invalid code');

export const EmailBindStartRequest = z.object({
	email: EmailType.describe('Email address to bind to the account'),
});

export type EmailBindStartRequest = z.infer<typeof EmailBindStartRequest>;

export const EmailBindStartResponse = z.object({
	ticket: createStringType(1, 256).describe('Ticket for the verification step'),
	email: EmailType.describe('Email address the code was sent to'),
	code_expires_at: createStringType(1, 64).describe('When the verification code expires'),
	resend_available_at: createStringType(1, 64).describe('When another code can be requested'),
});

export type EmailBindStartResponse = z.infer<typeof EmailBindStartResponse>;

export const EmailBindVerifyRequest = z.object({
	ticket: createStringType(1, 256).describe('Ticket returned by the bind start step'),
	code: SixDigitCodeType.describe('Verification code sent to the email address'),
});

export type EmailBindVerifyRequest = z.infer<typeof EmailBindVerifyRequest>;

export const EmailBindVerifyResponse = z.object({
	email: EmailType.describe('Verified email address bound to the account'),
	email_verified: z.literal(true).describe('Whether the email address is verified'),
});

export type EmailBindVerifyResponse = z.infer<typeof EmailBindVerifyResponse>;

function requireResetIdentifier(value: unknown): unknown {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
	const {email, login, ...rest} = value as Record<string, unknown>;
	const identifier = typeof login === 'string' && login.trim() !== '' ? login : email;
	return {...rest, login: identifier};
}

export const EmailPasswordResetStartRequest = z.preprocess(
	requireResetIdentifier,
	z.object({
		login: createStringType(1, 320).describe(
			'Account identifier: username (or username#tag) on username instances, or a verified email address',
		),
	}),
);

export type EmailPasswordResetStartRequest = z.infer<typeof EmailPasswordResetStartRequest>;

export const EmailPasswordResetStartResponse = z.object({
	ticket: createStringType(1, 256).describe('Ticket for the verification step'),
	email: EmailType.describe('Email address the code was sent to'),
	code_expires_at: createStringType(1, 64).describe('When the verification code expires'),
	resend_available_at: createStringType(1, 64).describe('When another code can be requested'),
});

export type EmailPasswordResetStartResponse = z.infer<typeof EmailPasswordResetStartResponse>;

export const EmailPasswordResetCompleteRequest = z.object({
	ticket: createStringType(1, 256).describe('Ticket returned by the reset start step'),
	code: SixDigitCodeType.describe('Verification code sent to the email address'),
	password: PasswordType.describe('New account password'),
});

export type EmailPasswordResetCompleteRequest = z.infer<typeof EmailPasswordResetCompleteRequest>;

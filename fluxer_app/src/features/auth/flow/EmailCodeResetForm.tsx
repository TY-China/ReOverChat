// SPDX-License-Identifier: AGPL-3.0-or-later

import type {RuntimeConfigSnapshot} from '@app/features/app/state/InstanceSnapshotStore';
import * as AuthenticationCommands from '@app/features/auth/commands/AuthenticationCommands';
import FormField from '@app/features/auth/flow/AuthFormField';
import {AuthFormStatus, rateLimitRetrySeconds} from '@app/features/auth/flow/AuthFormStatus';
import sharedStyles from '@app/features/auth/flow/AuthPageStyles.module.css';
import {AuthActions, AuthStep} from '@app/features/auth/flow/AuthStep';
import {ReadbackAddress} from '@app/features/auth/flow/EmailReadback';
import MfaScreen from '@app/features/auth/flow/MfaScreen';
import {PASSWORD_RULES_ATTRIBUTE, PasswordRules} from '@app/features/auth/flow/PasswordRules';
import {QuietButton} from '@app/features/auth/flow/QuietButton';
import {type StepTitleChangeHandler, useReportStepTitle} from '@app/features/auth/flow/useReportStepTitle';
import {getAuthErrorMessage} from '@app/features/auth/hooks/useAuthForm';
import {formatCountdown, useResendCooldown} from '@app/features/auth/hooks/useResendCooldown';
import {
	completeEmailPasswordReset,
	type LoginSuccessPayload,
	type MfaChallenge,
} from '@app/features/auth/state/AuthFlow';
import {
	TWO_FACTOR_AUTHENTICATION_DESCRIPTOR,
	VERIFICATION_CODE_DESCRIPTOR,
} from '@app/features/i18n/utils/CommonMessageDescriptors';
import {formatRateLimitDuration} from '@app/features/i18n/utils/RateLimitDuration';
import {instanceTargetFromSnapshot} from '@app/features/platform/transport/InstanceHTTP';
import {failureValidationErrors} from '@app/features/platform/utils/ResponseInspection';
import {Button} from '@app/features/ui/button/Button';
import type {I18n} from '@lingui/core';
import {msg} from '@lingui/core/macro';
import {useLingui} from '@lingui/react/macro';
import {observer} from 'mobx-react-lite';
import type {ReactNode} from 'react';
import {useId, useState} from 'react';

const RESET_BY_EMAIL_TITLE_DESCRIPTOR = msg({
	message: 'Reset your password',
	comment: 'Heading of the email code password reset flow on instances that use usernames.',
});
const RESET_BY_EMAIL_INTRO_DESCRIPTOR = msg({
	message: "Enter your email or username and we'll email a 6-digit code to the verified email on the account.",
	comment: 'Text under the heading of the email code password reset request screen.',
});
const EMAIL_OR_USERNAME_DESCRIPTOR = msg({
	message: 'Email or username',
	comment: 'Label of the identifier field on the email code password reset request screen.',
});
const SEND_CODE_DESCRIPTOR = msg({
	message: 'Send code',
	comment: 'Button on the email code password reset request screen.',
});
const CODE_SENT_TITLE_DESCRIPTOR = msg({
	message: 'Check your email',
	comment: 'Heading after a password reset code was requested by email.',
});
const ENTER_CODE_DESCRIPTOR = msg({
	message: 'Enter the code and choose a new password.',
	comment: 'Text under the heading on the screen where the emailed reset code is entered.',
});
const NEW_PASSWORD_DESCRIPTOR = msg({
	message: 'New password',
	comment: 'Label of the new password field in the email code reset flow.',
});
const CONFIRM_NEW_PASSWORD_DESCRIPTOR = msg({
	message: 'Confirm new password',
	comment: 'Label of the new password confirmation field in the email code reset flow.',
});
const PASSWORDS_DO_NOT_MATCH_DESCRIPTOR = msg({
	message: 'Passwords do not match',
	comment: 'Error when the new password and its confirmation differ.',
});
const RESET_PASSWORD_DESCRIPTOR = msg({
	message: 'Reset password',
	comment: 'Button that submits the emailed code and the new password.',
});
const ENTER_IDENTIFIER_DESCRIPTOR = msg({
	message: 'Enter your email or username.',
	comment: 'Error when the identifier field is empty on the email code password reset request screen.',
});
const ENTER_CODE_ERROR_DESCRIPTOR = msg({
	message: 'Enter the 6-digit code from the email.',
	comment: 'Error when the code field is empty on the email code password reset screen.',
});
const ENTER_PASSWORD_ERROR_DESCRIPTOR = msg({
	message: 'Enter a new password.',
	comment: 'Error when the new password field is empty on the email code password reset screen.',
});
const TOO_MANY_REQUESTS_DESCRIPTOR = msg({
	message: 'Too many requests. Try again in {duration}.',
	comment: 'Error when the email reset code was requested too many times. duration is a short time like "2 minutes".',
});
const USE_DIFFERENT_IDENTIFIER_DESCRIPTOR = msg({
	message: 'Use a different email or username',
	comment: 'Button that goes back to the identifier step of the email code password reset flow.',
});
const SEND_CODE_AGAIN_DESCRIPTOR = msg({
	message: 'Send the code again',
	comment: 'Button that requests another password reset code by email.',
});

interface EmailCodeResetFormProps {
	readonly runtimeSnapshot: RuntimeConfigSnapshot;
	readonly onReset: (payload: LoginSuccessPayload) => Promise<void>;
	readonly footerLink?: ReactNode;
	readonly recoveryLink?: ReactNode;
	readonly onStepTitleChange?: StepTitleChangeHandler | null;
}

interface FieldErrors {
	identifier?: string;
	code?: string;
	password?: string;
	confirm_password?: string;
}

interface ParsedRequestError {
	readonly fieldErrors: FieldErrors;
	readonly formError: string | null;
}

function parseRequestError(error: unknown, i18n: I18n): ParsedRequestError {
	const violations = failureValidationErrors(error) ?? [];
	if (violations.length === 0) {
		const retry = rateLimitRetrySeconds(error);
		if (retry !== null) {
			return {
				fieldErrors: {},
				formError: i18n._(TOO_MANY_REQUESTS_DESCRIPTOR, {duration: formatRateLimitDuration(i18n, retry)}),
			};
		}
		return {fieldErrors: {}, formError: getAuthErrorMessage(error, i18n)};
	}
	const collected: Record<string, string> = {};
	for (const fault of violations) {
		const existing = collected[fault.path];
		collected[fault.path] = existing ? `${existing} ${fault.message}` : fault.message;
	}
	return {fieldErrors: collected, formError: null};
}

function isReadableEmail(value: string | null): value is string {
	return value !== null && value.includes('@') && !value.endsWith('@invalid.local');
}

export const EmailCodeResetForm = observer(function EmailCodeResetForm({
	runtimeSnapshot,
	onReset,
	footerLink = null,
	recoveryLink = null,
	onStepTitleChange = null,
}: EmailCodeResetFormProps) {
	const {i18n} = useLingui();
	const target = instanceTargetFromSnapshot(runtimeSnapshot);
	const identifierId = useId();
	const codeId = useId();
	const passwordId = useId();
	const confirmPasswordId = useId();
	const rulesId = useId();

	const [step, setStep] = useState<'request' | 'verify'>('request');
	const [identifier, setIdentifier] = useState('');
	const [ticket, setTicket] = useState<string | null>(null);
	const [sentTo, setSentTo] = useState<string | null>(null);
	const [sentAt, setSentAt] = useState<number | null>(null);
	const [code, setCode] = useState('');
	const [password, setPassword] = useState('');
	const [confirmPassword, setConfirmPassword] = useState('');
	const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
	const [formError, setFormError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);

	const cooldownSeconds = useResendCooldown(sentAt === null ? null : sentAt + 60_000);
	const countdown = formatCountdown(cooldownSeconds);
	const title = i18n._(step === 'request' ? RESET_BY_EMAIL_TITLE_DESCRIPTOR : CODE_SENT_TITLE_DESCRIPTOR);
	useReportStepTitle(onStepTitleChange, mfaChallenge ? i18n._(TWO_FACTOR_AUTHENTICATION_DESCRIPTOR) : title);

	const clearFieldError = (field: keyof FieldErrors) => {
		setFieldErrors((current) => {
			if (current[field] === undefined) return current;
			const next = {...current};
			delete next[field];
			return next;
		});
	};

	const startRequest = async () => {
		const value = identifier.trim();
		if (value.length === 0) {
			setFieldErrors({identifier: i18n._(ENTER_IDENTIFIER_DESCRIPTOR)});
			return;
		}
		setSubmitting(true);
		setFormError(null);
		try {
			const started = await AuthenticationCommands.startEmailPasswordReset(value, target);
			setTicket(started.ticket);
			setSentTo(started.email);
			setSentAt(Date.now());
			setFieldErrors({});
			setStep('verify');
		} catch (error) {
			const parsed = parseRequestError(error, i18n);
			setFieldErrors(parsed.fieldErrors);
			setFormError(parsed.formError);
		} finally {
			setSubmitting(false);
		}
	};

	const submitVerify = async (event: {preventDefault: () => void}) => {
		event.preventDefault();
		if (ticket === null) {
			setStep('request');
			return;
		}
		const errors: FieldErrors = {};
		if (code.trim().length === 0) errors.code = i18n._(ENTER_CODE_ERROR_DESCRIPTOR);
		if (password.length === 0) errors.password = i18n._(ENTER_PASSWORD_ERROR_DESCRIPTOR);
		if (password !== confirmPassword) errors.confirm_password = i18n._(PASSWORDS_DO_NOT_MATCH_DESCRIPTOR);
		if (Object.keys(errors).length > 0) {
			setFieldErrors(errors);
			return;
		}
		setSubmitting(true);
		setFormError(null);
		try {
			const result = await completeEmailPasswordReset({ticket, code: code.trim(), password, target});
			if (result.type === 'mfa') {
				setMfaChallenge(result.challenge);
				AuthenticationCommands.setMfaTicket({...result.challenge, runtimeSnapshot});
				return;
			}
			AuthenticationCommands.clearMfaTicket();
			await onReset(result.payload);
		} catch (error) {
			const parsed = parseRequestError(error, i18n);
			setFieldErrors(parsed.fieldErrors);
			setFormError(parsed.formError);
		} finally {
			setSubmitting(false);
		}
	};

	const handleMfaSuccess = async (payload: LoginSuccessPayload) => {
		AuthenticationCommands.clearMfaTicket();
		setMfaChallenge(null);
		await onReset(payload);
	};
	const handleMfaCancel = () => {
		AuthenticationCommands.clearMfaTicket();
		setMfaChallenge(null);
	};

	if (mfaChallenge) {
		return (
			<MfaScreen
				challenge={mfaChallenge}
				onSuccess={handleMfaSuccess}
				onCancel={handleMfaCancel}
				offerBrowserSignIn={false}
				onStepTitleChange={onStepTitleChange}
				data-flx="auth.email-code-reset-form.mfa-screen"
			/>
		);
	}

	if (step === 'verify') {
		return (
			<AuthStep
				title={title}
				showTitle={onStepTitleChange == null}
				subtitle={
					<>
						{i18n._(ENTER_CODE_DESCRIPTOR)}
						{isReadableEmail(sentTo) ? (
							<>
								{' '}
								<ReadbackAddress email={sentTo} data-flx="auth.email-code-reset-form.sent-to" />
							</>
						) : null}
					</>
				}
				focusHeading
				data-flx="auth.email-code-reset-form.verify-step"
			>
				<AuthFormStatus message={formError} data-flx="auth.email-code-reset-form.error" />
				<form onSubmit={submitVerify} noValidate data-flx="auth.email-code-reset-form.verify-form">
					<FormField
						id={codeId}
						name="code"
						type="text"
						inputMode="numeric"
						autoComplete="one-time-code"
						autoCapitalize="none"
						autoCorrect="off"
						spellCheck={false}
						enterKeyHint="next"
						required
						label={i18n._(VERIFICATION_CODE_DESCRIPTOR)}
						value={code}
						onChange={(value) => {
							clearFieldError('code');
							setCode(value);
						}}
						error={fieldErrors.code}
						data-flx="auth.email-code-reset-form.code-field"
					/>
					<div className={sharedStyles.fieldStack} data-flx="auth.email-code-reset-form.password-group">
						<FormField
							id={passwordId}
							name="password"
							type="password"
							autoComplete="new-password"
							passwordrules={PASSWORD_RULES_ATTRIBUTE}
							required
							label={i18n._(NEW_PASSWORD_DESCRIPTOR)}
							value={password}
							onChange={(value) => {
								clearFieldError('password');
								setPassword(value);
							}}
							aria-describedby={rulesId}
							error={fieldErrors.password}
							data-flx="auth.email-code-reset-form.password-field"
						/>
						<PasswordRules id={rulesId} value={password} data-flx="auth.email-code-reset-form.password-rules" />
					</div>
					<FormField
						id={confirmPasswordId}
						name="confirm_password"
						type="password"
						autoComplete="new-password"
						required
						label={i18n._(CONFIRM_NEW_PASSWORD_DESCRIPTOR)}
						value={confirmPassword}
						onChange={(value) => {
							clearFieldError('confirm_password');
							setConfirmPassword(value);
						}}
						error={fieldErrors.confirm_password}
						data-flx="auth.email-code-reset-form.confirm-password-field"
					/>
					<AuthActions
						primary={
							<Button type="submit" submitting={submitting} data-flx="auth.email-code-reset-form.submit">
								{i18n._(RESET_PASSWORD_DESCRIPTOR)}
							</Button>
						}
						secondary={
							<QuietButton
								onClick={() => {
									setStep('request');
									setFormError(null);
									setFieldErrors({});
								}}
								data-flx="auth.email-code-reset-form.use-different-identifier"
							>
								{i18n._(USE_DIFFERENT_IDENTIFIER_DESCRIPTOR)}
							</QuietButton>
						}
						data-flx="auth.email-code-reset-form.verify-actions"
					/>
				</form>
				{cooldownSeconds > 0 ? (
					<p className={sharedStyles.fieldHint} data-flx="auth.email-code-reset-form.resend-countdown">
						{i18n._(msg`Resend in ${countdown}`)}
					</p>
				) : (
					<QuietButton
						disabled={submitting}
						onClick={() => void startRequest()}
						data-flx="auth.email-code-reset-form.resend"
					>
						{i18n._(SEND_CODE_AGAIN_DESCRIPTOR)}
					</QuietButton>
				)}
				{recoveryLink}
			</AuthStep>
		);
	}

	return (
		<AuthStep
			title={title}
			showTitle={onStepTitleChange == null}
			subtitle={i18n._(RESET_BY_EMAIL_INTRO_DESCRIPTOR)}
			data-flx="auth.email-code-reset-form.request-step"
		>
			<AuthFormStatus message={formError} data-flx="auth.email-code-reset-form.error" />
			<form
				onSubmit={(event) => {
					event.preventDefault();
					void startRequest();
				}}
				noValidate
				data-flx="auth.email-code-reset-form.request-form"
			>
				<FormField
					id={identifierId}
					name="login"
					type="text"
					autoComplete="username"
					autoCapitalize="none"
					autoCorrect="off"
					spellCheck={false}
					enterKeyHint="send"
					autoFocus
					required
					label={i18n._(EMAIL_OR_USERNAME_DESCRIPTOR)}
					value={identifier}
					onChange={(value) => {
						clearFieldError('identifier');
						setIdentifier(value);
					}}
					error={fieldErrors.identifier}
					data-flx="auth.email-code-reset-form.identifier-field"
				/>
				<AuthActions
					primary={
						<Button type="submit" submitting={submitting} data-flx="auth.email-code-reset-form.send-code">
							{i18n._(SEND_CODE_DESCRIPTOR)}
						</Button>
					}
					secondary={footerLink}
					data-flx="auth.email-code-reset-form.request-actions"
				/>
			</form>
			{recoveryLink ? <div data-flx="auth.email-code-reset-form.recovery-link">{recoveryLink}</div> : null}
		</AuthStep>
	);
});

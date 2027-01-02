// SPDX-License-Identifier: AGPL-3.0-or-later

import * as Modal from '@app/features/app/components/dialogs/Modal';
import {EXAMPLE_PERSONAL_EMAIL} from '@app/features/app/config/I18nDisplayConstants';
import {useFormSubmit} from '@app/features/app/hooks/useFormSubmit';
import {VERIFICATION_CODE_DESCRIPTOR, VERIFY_DESCRIPTOR} from '@app/features/i18n/utils/CommonMessageDescriptors';
import {Button} from '@app/features/ui/button/Button';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import * as ToastCommands from '@app/features/ui/commands/ToastCommands';
import {Form} from '@app/features/ui/components/form/Form';
import {Input} from '@app/features/ui/components/form/FormInput';
import {SteppedCarousel} from '@app/features/ui/stepped_carousel/SteppedCarousel';
import * as UserCommands from '@app/features/user/commands/UserCommands';
import {
	INVALID_OR_EXPIRED_CODE_DESCRIPTOR,
	NEW_EMAIL_DESCRIPTOR,
} from '@app/features/user/utils/UserMessageDescriptors';
import * as FormUtils from '@app/lib/forms';
import {pushApiErrorModal} from '@app/lib/forms';
import {msg} from '@lingui/core/macro';
import {Trans, useLingui} from '@lingui/react/macro';
import {observer} from 'mobx-react-lite';
import {useEffect, useMemo, useState} from 'react';
import {useForm} from 'react-hook-form';

const BIND_EMAIL_TITLE_DESCRIPTOR = msg({
	message: 'Bind email',
	comment: 'Title of the modal where a username account adds an email address.',
});
const BIND_EMAIL_DESCRIPTION_DESCRIPTOR = msg({
	message:
		"We'll email you a 6-digit code to confirm the address. Once confirmed you can sign in with it and reset your password by email.",
	comment: 'Description of the email binding modal before the email address is entered.',
});
const EMAIL_BOUND_DESCRIPTOR = msg({
	message: 'Email bound',
	comment: 'Toast shown after an email address was successfully bound to the account.',
});
const EMAIL_BIND_START_FAILED_DESCRIPTOR = msg({
	message: 'Unable to send the code',
	comment: 'Error modal title when requesting an email binding code failed.',
});

type Stage = 'email' | 'verify';

interface EmailForm {
	email: string;
}

const STAGE_ORDER: ReadonlyArray<Stage> = ['email', 'verify'];

interface EmailBindModalProps {
	initialEmail?: string | null;
}

export const EmailBindModal = observer(({initialEmail = null}: EmailBindModalProps) => {
	const {i18n} = useLingui();
	const emailForm = useForm<EmailForm>({defaultValues: {email: initialEmail ?? ''}});
	const [stage, setStage] = useState<Stage>('email');
	const [email, setEmail] = useState<string | null>(initialEmail);
	const [ticket, setTicket] = useState<string | null>(null);
	const [code, setCode] = useState('');
	const [codeError, setCodeError] = useState<string | null>(null);
	const [resendAt, setResendAt] = useState<Date | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const id = window.setInterval(() => setNow(Date.now()), 1000);
		return () => window.clearInterval(id);
	}, []);
	const canResend = useMemo(() => resendAt === null || resendAt.getTime() <= now, [resendAt, now]);
	const secondsRemaining = useMemo(
		() => (resendAt ? Math.max(0, Math.ceil((resendAt.getTime() - now) / 1000)) : 0),
		[resendAt, now],
	);
	const resolveApiError = (error: unknown, fallback: string): string =>
		error && typeof error === 'object' && 'body' in error ? FormUtils.extractErrorMessage(i18n, error) : fallback;
	const sendCode = async (address: string): Promise<void> => {
		const result = await UserCommands.startEmailBind(address);
		setTicket(result.ticket);
		setEmail(result.email);
		setResendAt(result.resend_available_at ? new Date(result.resend_available_at) : null);
		setStage('verify');
	};
	const handleSendCode = async (data: EmailForm) => {
		setSubmitting(true);
		try {
			await sendCode(data.email.trim());
		} catch (error: unknown) {
			pushApiErrorModal(i18n, error, i18n._(EMAIL_BIND_START_FAILED_DESCRIPTOR));
		} finally {
			setSubmitting(false);
		}
	};
	const handleResend = async () => {
		if (!email || !canResend) return;
		setSubmitting(true);
		try {
			await sendCode(email);
		} catch (error: unknown) {
			pushApiErrorModal(i18n, error, i18n._(EMAIL_BIND_START_FAILED_DESCRIPTOR));
		} finally {
			setSubmitting(false);
		}
	};
	const handleVerify = async () => {
		if (!ticket) return;
		setSubmitting(true);
		setCodeError(null);
		try {
			await UserCommands.verifyEmailBind(ticket, code.trim());
			ToastCommands.createToast({type: 'success', children: i18n._(EMAIL_BOUND_DESCRIPTOR)});
			ModalCommands.pop();
		} catch (error: unknown) {
			setCodeError(resolveApiError(error, i18n._(INVALID_OR_EXPIRED_CODE_DESCRIPTOR)));
		} finally {
			setSubmitting(false);
		}
	};
	const {handleSubmit: handleEmailSubmit} = useFormSubmit({
		form: emailForm,
		onSubmit: handleSendCode,
		defaultErrorField: 'email',
	});
	const emailLabel = email ?? '';
	const renderStageBody = () => {
		if (stage === 'email') {
			return (
				<Form
					form={emailForm}
					onSubmit={handleEmailSubmit}
					aria-label={i18n._(BIND_EMAIL_TITLE_DESCRIPTOR)}
					data-flx="user.email-bind-modal.form.email-submit"
				>
					<Modal.Description data-flx="user.email-bind-modal.description">
						{i18n._(BIND_EMAIL_DESCRIPTION_DESCRIPTOR)}
					</Modal.Description>
					<Modal.InputGroup data-flx="user.email-bind-modal.input-group">
						<Input
							data-flx="user.email-bind-modal.input.email"
							{...emailForm.register('email')}
							autoComplete="email"
							autoFocus={true}
							error={emailForm.formState.errors.email?.message}
							label={i18n._(NEW_EMAIL_DESCRIPTOR)}
							maxLength={256}
							minLength={1}
							placeholder={EXAMPLE_PERSONAL_EMAIL}
							required={true}
							type="email"
						/>
					</Modal.InputGroup>
				</Form>
			);
		}
		return (
			<>
				<Modal.Description data-flx="user.email-bind-modal.description--verify">
					<Trans>Enter the code we emailed to {emailLabel}.</Trans>
				</Modal.Description>
				<Modal.InputGroup data-flx="user.email-bind-modal.input-group--verify">
					<Input
						autoFocus={true}
						value={code}
						onChange={(event) => setCode(event.target.value)}
						label={i18n._(VERIFICATION_CODE_DESCRIPTOR)}
						placeholder="123456"
						required={true}
						error={codeError ?? undefined}
						sensitive
						data-flx="user.email-bind-modal.input.code"
					/>
				</Modal.InputGroup>
			</>
		);
	};
	const renderFooter = () => {
		if (stage === 'email') {
			return (
				<>
					<Button onClick={ModalCommands.pop} variant="secondary" data-flx="user.email-bind-modal.button.cancel">
						<Trans>Cancel</Trans>
					</Button>
					<Button onClick={handleEmailSubmit} submitting={submitting} data-flx="user.email-bind-modal.button.send-code">
						<Trans>Send code</Trans>
					</Button>
				</>
			);
		}
		return (
			<>
				<Button onClick={ModalCommands.pop} variant="secondary" data-flx="user.email-bind-modal.button.cancel--verify">
					<Trans>Cancel</Trans>
				</Button>
				<Button
					onClick={handleResend}
					disabled={!canResend || submitting}
					data-flx="user.email-bind-modal.button.resend"
				>
					{canResend ? <Trans>Resend</Trans> : <Trans>Resend ({secondsRemaining}s)</Trans>}
				</Button>
				<Button onClick={handleVerify} submitting={submitting} data-flx="user.email-bind-modal.button.verify">
					{i18n._(VERIFY_DESCRIPTOR)}
				</Button>
			</>
		);
	};
	return (
		<Modal.Root size="small" centered data-flx="user.email-bind-modal.modal-root">
			<Modal.Header title={i18n._(BIND_EMAIL_TITLE_DESCRIPTOR)} data-flx="user.email-bind-modal.modal-header" />
			<Modal.Content data-flx="user.email-bind-modal.modal-content">
				<Modal.ContentLayout data-flx="user.email-bind-modal.modal-content-layout">
					<SteppedCarousel step={stage} steps={STAGE_ORDER} data-flx="user.email-bind-modal.stepped-carousel">
						{renderStageBody()}
					</SteppedCarousel>
				</Modal.ContentLayout>
			</Modal.Content>
			<Modal.Footer data-flx="user.email-bind-modal.footer">{renderFooter()}</Modal.Footer>
		</Modal.Root>
	);
});

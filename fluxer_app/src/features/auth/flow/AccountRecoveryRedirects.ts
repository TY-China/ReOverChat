// SPDX-License-Identifier: AGPL-3.0-or-later

import {Routes} from '@app/app/Routes';
import type {RuntimeConfigSnapshot} from '@app/features/app/state/InstanceSnapshotStore';
import {usesUsernameSignIn} from '@app/features/app/utils/AccountIdentityFeatures';

export function resolveForgotPasswordRedirect(runtimeSnapshot: RuntimeConfigSnapshot): string | null {
	if (!runtimeSnapshot.features.emails_enabled) {
		return usesUsernameSignIn(runtimeSnapshot.features) ? Routes.RECOVER_ACCOUNT : Routes.LOGIN;
	}
	return null;
}

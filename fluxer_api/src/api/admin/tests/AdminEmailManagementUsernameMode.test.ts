// SPDX-License-Identifier: AGPL-3.0-or-later

import {createTestAccount, setUserACLs, type TestAccount} from '@app/api/auth/tests/AuthTestUtils';
import {getConfig} from '@app/api/Config';
import {getInstanceConfigRepository} from '@app/api/middleware/ServiceSingletons';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {HTTP_STATUS} from '@app/api/test/TestConstants';
import {createBuilder} from '@app/api/test/TestRequestBuilder';
import {AccountIdentityModes} from '@fluxer/constants/src/AccountIdentityConstants';
import {AdminACLs} from '@fluxer/constants/src/AdminACLs';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, it} from 'vitest';

interface AdminUserResponse {
	email: string | null;
	email_verified: boolean;
}

describe('admin email management on a username-mode instance', () => {
	let harness: ApiTestHarness;
	let admin: TestAccount;
	let target: TestAccount;
	let originalSelfHosted: boolean;

	beforeAll(async () => {
		harness = await createApiTestHarness();
	});

	beforeEach(async () => {
		await harness.reset();
		// Accounts are created before the instance switches to the hybrid username identity.
		admin = await setUserACLs(harness, await createTestAccount(harness), [AdminACLs.WILDCARD]);
		target = await createTestAccount(harness);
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
	});

	afterEach(() => {
		getConfig().instance.selfHosted = originalSelfHosted;
	});

	afterAll(async () => {
		await harness.shutdown();
	});

	it('lets an admin change and verify a user email without an email identity instance', async () => {
		const newEmail = `admin-changed-${target.userId}@example.com`;
		const changed = await createBuilder<{user: AdminUserResponse}>(harness, admin.token)
			.patch(`/admin/users/${target.userId}/email`)
			.body({email: newEmail})
			.expect(HTTP_STATUS.OK)
			.execute();
		expect(changed.user.email).toBe(newEmail);

		const verified = await createBuilder<{user: AdminUserResponse}>(harness, admin.token)
			.put(`/admin/users/${target.userId}/email-verification`)
			.body({})
			.expect(HTTP_STATUS.OK)
			.execute();
		expect(verified.user.email).toBe(newEmail);
		expect(verified.user.email_verified).toBe(true);
	});

	it('records the email change in the user change log for audit', async () => {
		const newEmail = `audited-${target.userId}@example.com`;
		await createBuilder(harness, admin.token)
			.patch(`/admin/users/${target.userId}/email`)
			.body({email: newEmail})
			.expect(HTTP_STATUS.OK)
			.execute();
		const log = await createBuilder<{entries: Array<{action?: string; change_type?: string}>}>(harness, admin.token)
			.get(`/admin/users/${target.userId}/change-log`)
			.expect(HTTP_STATUS.OK)
			.execute();
		const serialized = JSON.stringify(log);
		expect(serialized).toContain(newEmail);
	});
});

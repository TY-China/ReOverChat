// SPDX-License-Identifier: AGPL-3.0-or-later

import {createHash} from 'node:crypto';
import {createAuthHarness, createTestAccount, setUserACLs, type TestAccount} from '@app/api/auth/tests/AuthTestUtils';
import {getConfig} from '@app/api/Config';
import {getInstanceConfigRepository} from '@app/api/middleware/ServiceSingletons';
import type {ApiTestHarness} from '@app/api/test/ApiTestHarness';
import {server} from '@app/api/test/msw/server';
import {createBuilder, createBuilderWithoutAuth} from '@app/api/test/TestRequestBuilder';
import {AccountIdentityModes} from '@fluxer/constants/src/AccountIdentityConstants';
import {ValidationErrorCodes} from '@fluxer/constants/src/ValidationErrorCodes';
import {HttpResponse, http} from 'msw';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, it} from 'vitest';

const AUTHORIZE_URL = 'https://1.1.1.1/login/oauth/authorize';
const TOKEN_URL = 'https://1.1.1.1/login/oauth/access_token';
const USERINFO_URL = 'https://1.1.1.1/user';
const SSO_REDIRECT_PATH = '/auth/sso/callback';

interface SsoStartResponse {
	authorization_url: string;
	state: string;
	redirect_uri: string;
	client_binding: string;
}

interface SsoCompleteResponse {
	token: string;
	user_id: string;
	redirect_to: string;
}

interface ErrorBody {
	code: string;
	errors?: Array<{path: string; code: string}>;
}

describe('Auth SSO with a generic OAuth 2.0 provider (GitHub style)', () => {
	let harness: ApiTestHarness;
	let admin: TestAccount;
	let account: TestAccount;
	let originalSelfHosted: boolean;
	let tokenRequests: Array<URLSearchParams>;

	beforeAll(async () => {
		harness = await createAuthHarness();
		originalSelfHosted = getConfig().instance.selfHosted;
	});

	beforeEach(async () => {
		await harness.reset();
		getConfig().instance.selfHosted = originalSelfHosted;
		tokenRequests = [];
		admin = await setUserACLs(harness, await createTestAccount(harness), [
			'admin:authenticate',
			'instance:config:update',
			'instance:config:view',
		]);
		account = await createTestAccount(harness);
		getConfig().instance.selfHosted = true;
		const repository = getInstanceConfigRepository();
		await repository.setAccountIdentityMode(AccountIdentityModes.USERNAME, 'setup');
		await repository.setAppPublicConfig({setup: {configured: true}});
		await createBuilder(harness, admin.token)
			.patch('/admin/instance/config')
			.body({
				sso: {
					enabled: true,
					enforced: false,
					display_name: 'GitHub',
					issuer: null,
					authorization_url: AUTHORIZE_URL,
					token_url: TOKEN_URL,
					userinfo_url: USERINFO_URL,
					jwks_url: null,
					client_id: 'github-client',
					client_secret: 'github-secret',
					scope: 'read:user user:email',
					allowed_domains: [],
					auto_provision: true,
				},
			})
			.expect(200)
			.execute();
	});

	afterEach(() => {
		getConfig().instance.selfHosted = originalSelfHosted;
	});

	afterAll(async () => {
		await harness?.shutdown();
	});

	function mockGithub(subjectId: number, login: string) {
		server.use(
			http.post(TOKEN_URL, async ({request}) => {
				const body = new URLSearchParams(await request.text());
				tokenRequests.push(body);
				expect(body.get('grant_type')).toBe('authorization_code');
				expect(body.get('code')).toBe('github-code');
				return HttpResponse.json({access_token: 'gho_test_token', token_type: 'bearer'});
			}),
			http.get(USERINFO_URL, ({request}) => {
				if (request.headers.get('authorization') !== 'Bearer gho_test_token') {
					return new HttpResponse(null, {status: 401});
				}
				return HttpResponse.json({id: subjectId, login, name: null, email: null});
			}),
		);
	}

	it('signs in through an OAuth 2.0 provider without an issuer and links by the numeric id', async () => {
		mockGithub(9001, 'octocat');
		const start = await createBuilderWithoutAuth<SsoStartResponse>(harness)
			.post('/auth/sso/start')
			.body({redirect_to: '/me'})
			.execute();
		const authorize = new URL(start.authorization_url);
		expect(authorize.origin + authorize.pathname).toBe(AUTHORIZE_URL);
		expect(authorize.searchParams.get('client_id')).toBe('github-client');
		expect(authorize.searchParams.get('scope')).toBe('read:user user:email');
		expect(authorize.searchParams.get('redirect_uri')).toBe(start.redirect_uri);
		expect(new URL(start.redirect_uri).pathname).toBe(SSO_REDIRECT_PATH);
		expect(authorize.searchParams.get('code_challenge_method')).toBe('S256');
		expect(authorize.searchParams.get('code_challenge')).toBeTruthy();
		expect(authorize.searchParams.get('nonce')).toBeTruthy();

		const completed = await createBuilderWithoutAuth<SsoCompleteResponse>(harness)
			.post('/auth/sso/complete')
			.body({code: 'github-code', state: start.state, client_binding: start.client_binding})
			.execute();
		expect(completed.token).toBeTruthy();
		expect(completed.user_id).toBeTruthy();

		// The token exchange repeats the SSO callback and the PKCE verifier that
		// matches the challenge sent to the authorization endpoint.
		const tokenRequest = tokenRequests[0];
		expect(tokenRequest?.get('redirect_uri')).toBe(start.redirect_uri);
		const verifier = tokenRequest?.get('code_verifier') ?? '';
		expect(verifier.length).toBeGreaterThan(0);
		expect(createHash('sha256').update(verifier).digest('base64url')).toBe(
			authorize.searchParams.get('code_challenge'),
		);

		const me = await createBuilderWithoutAuth<{username: string; email: string | null}>(harness)
			.get('/users/@me')
			.header('authorization', `Bearer ${completed.token}`)
			.execute();
		expect(me.username).toBe('octocat');
		expect(me.email).toBeNull();

		// A second sign-in with the same provider id resolves to the same account.
		const startAgain = await createBuilderWithoutAuth<SsoStartResponse>(harness)
			.post('/auth/sso/start')
			.body({})
			.execute();
		const completedAgain = await createBuilderWithoutAuth<SsoCompleteResponse>(harness)
			.post('/auth/sso/complete')
			.body({code: 'github-code', state: startAgain.state, client_binding: startAgain.client_binding})
			.execute();
		expect(completedAgain.user_id).toBe(completed.user_id);
	});

	it('keeps the SSO sign-in callback separate from the GitHub connection callback', async () => {
		await createBuilder(harness, admin.token)
			.patch('/admin/instance/config')
			.body({
				integrations: {
					connection_providers: [
						{
							id: 'github',
							name: 'GitHub',
							enabled: true,
							kind: 'oauth2',
							issuer: null,
							authorization_url: AUTHORIZE_URL,
							token_url: TOKEN_URL,
							userinfo_url: USERINFO_URL,
							client_id: 'github-client',
							client_secret: 'github-connection-secret',
							scope: 'read:user user:email',
							id_path: 'id',
							name_path: 'login',
							profile_url_template: 'https://github.com/{name}',
						},
					],
				},
			})
			.expect(200)
			.execute();

		// The profile connection feature keeps its own callback on the API host.
		const {authorize_url} = await createBuilder<{authorize_url: string}>(harness, account.token)
			.post('/users/@me/connections/oauth/github/authorize')
			.execute();
		const connectionUrl = new URL(authorize_url);
		expect(connectionUrl.searchParams.get('redirect_uri')).toMatch(/\/api\/connections\/oauth\/github\/callback$/);

		// Sign-in always uses the SSO callback, even though a GitHub connection
		// provider with the same client is configured.
		const start = await createBuilderWithoutAuth<SsoStartResponse>(harness).post('/auth/sso/start').body({}).execute();
		const ssoAuthorize = new URL(start.authorization_url);
		expect(new URL(start.redirect_uri).pathname).toBe(SSO_REDIRECT_PATH);
		expect(ssoAuthorize.searchParams.get('redirect_uri')).toBe(start.redirect_uri);
		expect(ssoAuthorize.searchParams.get('redirect_uri')).not.toBe(connectionUrl.searchParams.get('redirect_uri'));
	});

	it('rejects a provider response without a usable account identifier', async () => {
		server.use(
			http.post(TOKEN_URL, () => HttpResponse.json({access_token: 'gho_test_token', token_type: 'bearer'})),
			http.get(USERINFO_URL, () => HttpResponse.json({login: 'octocat', email: null})),
		);
		const start = await createBuilderWithoutAuth<SsoStartResponse>(harness).post('/auth/sso/start').body({}).execute();
		await createBuilderWithoutAuth(harness)
			.post('/auth/sso/complete')
			.body({code: 'github-code', state: start.state, client_binding: start.client_binding})
			.expect(400)
			.execute();
	});

	it('treats a 200 token response without tokens as an invalid authorization code', async () => {
		// GitHub reports an unusable code with HTTP 200 and an error body.
		server.use(
			http.post(TOKEN_URL, () =>
				HttpResponse.json({
					error: 'bad_verification_code',
					error_description: 'The code passed is incorrect or expired.',
				}),
			),
		);
		const start = await createBuilderWithoutAuth<SsoStartResponse>(harness).post('/auth/sso/start').body({}).execute();
		const body = await createBuilderWithoutAuth<ErrorBody>(harness)
			.post('/auth/sso/complete')
			.body({code: 'github-code', state: start.state, client_binding: start.client_binding})
			.expect(400)
			.execute();
		expect(body.errors?.[0]?.code).toBe(ValidationErrorCodes.INVALID_SSO_AUTHORIZATION_CODE);
	});

	it('rejects an unknown or replayed SSO state', async () => {
		mockGithub(9002, 'octocat-state');
		const start = await createBuilderWithoutAuth<SsoStartResponse>(harness).post('/auth/sso/start').body({}).execute();

		const unknown = await createBuilderWithoutAuth<ErrorBody>(harness)
			.post('/auth/sso/complete')
			.body({code: 'github-code', state: 'unknown-state', client_binding: start.client_binding})
			.expect(400)
			.execute();
		expect(unknown.errors?.[0]?.code).toBe(ValidationErrorCodes.INVALID_OR_EXPIRED_SSO_STATE);

		await createBuilderWithoutAuth(harness)
			.post('/auth/sso/complete')
			.body({code: 'github-code', state: start.state, client_binding: start.client_binding})
			.expect(200)
			.execute();

		const replay = await createBuilderWithoutAuth<ErrorBody>(harness)
			.post('/auth/sso/complete')
			.body({code: 'github-code', state: start.state, client_binding: start.client_binding})
			.expect(400)
			.execute();
		expect(replay.errors?.[0]?.code).toBe(ValidationErrorCodes.INVALID_OR_EXPIRED_SSO_STATE);
	});
});

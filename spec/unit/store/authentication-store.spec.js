import { createPinia, setActivePinia } from 'pinia';
import { useAuthenticationStore } from '@/store';
import authenticationApi from '@/api/authentication-api';
import { httpError } from '../../helpers/http-errors';
import { lastMessage, messages } from '../../helpers/notifications';
import { PkceSignOnError, challengeFor } from '@feral-auth/pkce-client';

// Automocked, so the module keeps its real exports: verifySsoToken,
// verifyActorToken and logout
vi.mock('@/api/authentication-api');

// jsdom can't navigate to another page, and its window.location can't be
// replaced. It does navigate within a page by fragment, so the auth app's
// URL is pointed at a fragment of the test page, where the redirect can be
// read back
vi.mock('@/utils/constants', async importOriginal => ({
    ...await importOriginal(),
    feralAuthenticationAppUrl: `${window.location.origin}/#feral-auth`,
}));

const tokenKey = 'vigilant-token';

// A store created after `token` was stored, as on a reload
function storeWith(token) {
    localStorage.setItem(tokenKey, token);
    setActivePinia(createPinia());
    return useAuthenticationStore();
}

describe('useAuthenticationStore', () => {
    let store;
    let consoleError;

    beforeEach(() => {
        localStorage.clear();
        setActivePinia(createPinia());
        store = useAuthenticationStore();
        vi.useFakeTimers();
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.resetAllMocks();
        vi.restoreAllMocks();
    });

    describe('initial state', () => {
        it('starts logged out, with no app bar, when no token is stored', () => {
            expect(store.isAuthenticated).toBe(false);
            expect(store.showAppBar).toBe(false);
        });

        it('shows the app bar when a token is stored', () => {
            store = storeWith('a-token');

            expect(store.showAppBar).toBe(true);
        });

        // As in feral-authentication: a stored token counts only once the
        // router guard has verified it
        it('is not authenticated until the stored token is verified', () => {
            store = storeWith('a-token');

            expect(store.isAuthenticated).toBe(false);
        });
    });

    describe('startSignOn', () => {
        // The query of the auth app's /authorize, where the browser was sent
        async function signOnRequest() {
            await store.startSignOn();
            const [path, query] = window.location.hash.split('?');
            expect(path).toBe('#feral-auth/authorize');
            return Object.fromEntries(new URLSearchParams(query));
        }

        afterEach(() => {
            sessionStorage.clear();
            window.history.replaceState({}, '', '/');
        });

        it("sends the browser to the auth app's /authorize, for this application and its redirect URI", async () => {
            const request = await signOnRequest();

            expect(request).toEqual({
                response_type: 'code',
                client_id: 'test-application-id',
                redirect_uri: 'https://vh.test/apps/vigilant-harvest/callback',
                code_challenge: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
                code_challenge_method: 'S256',
                state: expect.stringMatching(/^[A-Za-z0-9_-]+$/),
            });
        });

        it('makes a new verifier and state each time', async () => {
            const first = await signOnRequest();
            const second = await signOnRequest();

            expect(second.state).not.toBe(first.state);
            expect(second.code_challenge).not.toBe(first.code_challenge);
        });
    });

    // @feral-auth/pkce-client checks the state and the request itself. These
    // check that the store gives it this app's configuration, and keeps the token
    describe('completeSignOn', () => {
        // feral-authentication-service's /token answers this, through fetch
        function tokenEndpointAnswers(status, body) {
            const fetch = vi.fn(async () => new Response(JSON.stringify(body), {
                status,
                headers: { 'content-type': 'application/json' },
            }));
            vi.stubGlobal('fetch', fetch);
            return fetch;
        }

        // The answer to a sign-on this store started, as feral-authentication sends it back
        async function answerWithCode() {
            await store.startSignOn();
            const request = Object.fromEntries(new URLSearchParams(window.location.hash.split('?')[1]));
            return { request, search: `?code=a-code&state=${request.state}` };
        }

        afterEach(() => {
            vi.unstubAllGlobals();
            sessionStorage.clear();
            window.history.replaceState({}, '', '/');
        });

        it("redeems the code at the service's /token, for this application, with the verifier it kept", async () => {
            const fetch = tokenEndpointAnswers(200, { access_token: 'actor-token', token_type: 'Bearer', expires_in: 3600 });
            const { request, search } = await answerWithCode();

            await store.completeSignOn(search);

            const [url, init] = fetch.mock.calls[0];
            expect(url).toBe('https://api.test/feral-authentication-service/v0/token');
            const form = Object.fromEntries(new URLSearchParams(init.body));
            expect(form).toEqual({
                grant_type: 'authorization_code',
                code: 'a-code',
                code_verifier: expect.any(String),
                client_id: 'test-application-id',
                redirect_uri: 'https://vh.test/apps/vigilant-harvest/callback',
            });
            expect(await challengeFor(form.code_verifier)).toBe(request.code_challenge);
        });

        it('stores the actor token, and logs in', async () => {
            tokenEndpointAnswers(200, { access_token: 'actor-token', token_type: 'Bearer', expires_in: 3600 });
            const { search } = await answerWithCode();

            await store.completeSignOn(search);

            expect(localStorage.getItem(tokenKey)).toBe('actor-token');
            expect(store.isAuthenticated).toBe(true);
            expect(store.showAppBar).toBe(true);
        });

        it('stores nothing, stays logged out, and rejects with the reason, when the code is refused', async () => {
            tokenEndpointAnswers(400, { error: 'invalid_grant', error_description: 'the code is used' });
            const { search } = await answerWithCode();

            const failure = await store.completeSignOn(search).catch(err => err);

            expect(failure).toBeInstanceOf(PkceSignOnError);
            expect(failure.reason).toBe('rejected');
            expect(failure.error).toBe('invalid_grant');
            expect(localStorage.getItem(tokenKey)).toBeNull();
            expect(store.isAuthenticated).toBe(false);
        });
    });

    describe('authenticate', () => {
        it('exchanges the SSO token, stores the actor token, and logs in', async () => {
            authenticationApi.verifySsoToken.mockResolvedValue('actor-token');

            await store.authenticate('sso-token');

            expect(authenticationApi.verifySsoToken).toHaveBeenCalledWith('sso-token');
            expect(localStorage.getItem(tokenKey)).toBe('actor-token');
            expect(store.isAuthenticated).toBe(true);
            expect(store.showAppBar).toBe(true);
            expect(messages()).toEqual([]);
        });

        it('says so in a toast, logs, and stays logged out, when the exchange fails', async () => {
            const err = httpError(401);
            authenticationApi.verifySsoToken.mockRejectedValue(err);

            await store.authenticate('sso-token');

            expect(store.isAuthenticated).toBe(false);
            expect(store.showAppBar).toBe(false);
            expect(localStorage.getItem(tokenKey)).toBeNull();
            expect(lastMessage()).toEqual({ color: 'error', text: 'error authenticating sso token' });
            expect(consoleError).toHaveBeenCalledWith(err);
        });
    });

    describe('verifyToken', () => {
        it('keeps a token the service accepts', async () => {
            authenticationApi.verifyActorToken.mockResolvedValue(true);
            store = storeWith('a-token');

            await store.verifyToken();

            expect(authenticationApi.verifyActorToken).toHaveBeenCalledWith('a-token');
            expect(store.isAuthenticated).toBe(true);
            expect(localStorage.getItem(tokenKey)).toBe('a-token');
        });

        // So it isn't asked about again on every protected page (backlog B7)
        it('forgets a token the service rejects, and hides the app bar', async () => {
            authenticationApi.verifyActorToken.mockResolvedValue(false);
            store = storeWith('a-token');
            expect(store.showAppBar).toBe(true);

            await store.verifyToken();

            expect(store.isAuthenticated).toBe(false);
            expect(localStorage.getItem(tokenKey)).toBeNull();
            expect(store.showAppBar).toBe(false);
        });

        it('asks about a null token when none is stored', async () => {
            authenticationApi.verifyActorToken.mockResolvedValue(false);

            await store.verifyToken();

            expect(authenticationApi.verifyActorToken).toHaveBeenCalledWith(null);
        });
    });

    describe('logout', () => {
        beforeEach(async () => {
            authenticationApi.verifyActorToken.mockResolvedValue(true);
            store = storeWith('a-token');
            await store.verifyToken();
        });

        it('clears the token and logs out locally', async () => {
            await store.logout();

            expect(localStorage.getItem(tokenKey)).toBeNull();
            expect(store.isAuthenticated).toBe(false);
            expect(store.showAppBar).toBe(false);
        });

        it('ends the session on the service, and gives no message', async () => {
            authenticationApi.logout.mockResolvedValue();

            await expect(store.logout()).resolves.toBeNull();

            expect(authenticationApi.logout).toHaveBeenCalledWith('a-token');
            expect(messages()).toEqual([]);
            expect(consoleError).not.toHaveBeenCalled();
        });

        it('gives no message when the service had already ended the session (401)', async () => {
            authenticationApi.logout.mockRejectedValue(httpError(401));

            await expect(store.logout()).resolves.toBeNull();

            expect(messages()).toEqual([]);
            expect(localStorage.getItem(tokenKey)).toBeNull();
        });

        // The caller gives it once the signed-out frame shows, or it would go with FrAppShell's toasts
        it('resolves to "error logging out", giving no message, when the service fails, and still logs out locally', async () => {
            const err = httpError(500);
            authenticationApi.logout.mockRejectedValue(err);

            await expect(store.logout()).resolves.toBe('error logging out');

            expect(messages()).toEqual([]);
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(localStorage.getItem(tokenKey)).toBeNull();
            expect(store.isAuthenticated).toBe(false);
        });
    });

    describe('tokenPresent', () => {
        it('is true when a token is stored', () => {
            store = storeWith('a-token');

            expect(store.tokenPresent()).toBe(true);
        });

        it('is false when none is', () => {
            expect(store.tokenPresent()).toBe(false);
        });
    });

    describe('clearToken', () => {
        it('removes the stored token', () => {
            store = storeWith('a-token');

            store.clearToken();

            expect(localStorage.getItem(tokenKey)).toBeNull();
        });
    });

    // Its actor getter read localStorage once and kept it, and nothing read
    // it: removed (backlog A5)
    it('has no actor getter', () => {
        expect('actor' in store).toBe(false);
    });
});

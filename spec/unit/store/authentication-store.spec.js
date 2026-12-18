import { createPinia, setActivePinia } from 'pinia';
import { useAuthenticationStore } from '@/store';
import authenticationApi from '@/api/authentication-api';
import { messages } from '../../helpers/notifications';
import { signedOnWith } from '../../helpers/sign-in';
import { PkceSignOnError, challengeFor } from '@feral-auth/pkce-client';
import { currentToken } from '@/utils/sign-on';

// Automocked, so the module keeps its real export, verifyActorToken
vi.mock('@/api/authentication-api');

// jsdom can't navigate to another page, and its window.location can't be
// replaced. It does navigate within a page by fragment, so the auth app's
// URL is pointed at a fragment of the test page, where the redirect can be
// read back
vi.mock('@/utils/constants', async importOriginal => ({
    ...await importOriginal(),
    feralAuthenticationAppUrl: `${window.location.origin}/#feral-auth`,
}));

// Where @feral-auth/pkce-client keeps a sign-in's tokens
const tokensKey = '@feral-auth/pkce-client:tokens:test-application-id';

const serviceUrl = 'https://api.test/feral-authentication-service/v0';

// The tokens feral-authentication-service's /token issues: an access token
// for 15 minutes, and a refresh token
const issued = (n) => ({
    access_token: `actor-token-${n}`,
    token_type: 'Bearer',
    expires_in: 900,
    refresh_token: `refresh-token-${n}`,
});

// feral-authentication-service, through fetch: /token answers each request
// with the next of `answers`, and /revoke with 200. An answer that is an
// Error is a failed request
function serviceAnswers(...answers) {
    const queue = [...answers];
    const fetch = vi.fn(async (url) => {
        if (url.endsWith('/revoke')) {
            return new Response(null, { status: 200 });
        }
        const next = queue.shift();
        if (next instanceof Error) {
            throw next;
        }
        const { status = 200, body } = next;
        return new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
        });
    });
    vi.stubGlobal('fetch', fetch);
    return fetch;
}

// What fetch sent to `path`, as a form
const formsSentTo = (fetch, path) => fetch.mock.calls
    .filter(([url]) => url === `${serviceUrl}${path}`)
    .map(([, init]) => Object.fromEntries(new URLSearchParams(init.body)));

// A store created after a sign-in with `token` was stored, as on a reload
function storeWith(token) {
    signedOnWith(token);
    setActivePinia(createPinia());
    return useAuthenticationStore();
}

describe('useAuthenticationStore', () => {
    let store;

    beforeEach(() => {
        localStorage.clear();
        setActivePinia(createPinia());
        store = useAuthenticationStore();
        vi.useFakeTimers();
        vi.spyOn(console, 'error').mockImplementation(() => {});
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

        // As in feral-authentication: a stored sign-in counts only once the
        // router guard has verified its token
        it('is not authenticated, and shows no app bar, until the stored sign-in is verified', () => {
            store = storeWith('a-token');

            expect(store.isAuthenticated).toBe(false);
            expect(store.showAppBar).toBe(false);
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
            const fetch = tokenEndpointAnswers(200, issued(1));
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

        it('keeps the tokens for the requests that follow, and logs in', async () => {
            tokenEndpointAnswers(200, issued(1));
            const { search } = await answerWithCode();

            await store.completeSignOn(search);

            expect(await currentToken()).toBe('actor-token-1');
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
            expect(localStorage.getItem(tokensKey)).toBeNull();
            expect(store.isAuthenticated).toBe(false);
        });
    });

    // @feral-auth/pkce-client refreshes the token. These check that the app
    // gives it this application's configuration, and which token is sent
    describe('the token each request sends', () => {
        // A PKCE sign-in, completed through the store
        async function signedInWithPkce(...answers) {
            const fetch = serviceAnswers({ body: issued(1) }, ...answers);
            await store.startSignOn();
            const request = Object.fromEntries(new URLSearchParams(window.location.hash.split('?')[1]));
            await store.completeSignOn(`?code=a-code&state=${request.state}`);
            return fetch;
        }

        afterEach(() => {
            vi.unstubAllGlobals();
            sessionStorage.clear();
            window.history.replaceState({}, '', '/');
        });

        it('is null with no sign-in', async () => {
            expect(await currentToken()).toBeNull();
        });

        // Where a single sign-on kept its token, before it was retired
        it('is null with only a token left under the old key', async () => {
            localStorage.setItem('vigilant-token', 'sso-actor-token');

            expect(await currentToken()).toBeNull();
        });

        it("is refreshed at the service's /token once it expires within a minute, for this application", async () => {
            const fetch = await signedInWithPkce({ body: issued(2) });
            vi.advanceTimersByTime(840 * 1000);

            expect(await currentToken()).toBe('actor-token-2');
            expect(formsSentTo(fetch, '/token')[1]).toEqual({
                grant_type: 'refresh_token',
                refresh_token: 'refresh-token-1',
                client_id: 'test-application-id',
            });
        });

        it('is null once the service refuses the refresh: the sign-in ended', async () => {
            await signedInWithPkce({ status: 400, body: { error: 'invalid_grant' } });
            vi.advanceTimersByTime(840 * 1000);

            expect(await currentToken()).toBeNull();
        });
    });

    describe('verifyToken', () => {
        afterEach(() => {
            vi.unstubAllGlobals();
        });

        it('keeps a token the service accepts', async () => {
            authenticationApi.verifyActorToken.mockResolvedValue(true);
            store = storeWith('a-token');

            await store.verifyToken();

            expect(authenticationApi.verifyActorToken).toHaveBeenCalledWith('a-token');
            expect(store.isAuthenticated).toBe(true);
            expect(await currentToken()).toBe('a-token');
        });

        // So it isn't asked about again on every protected page (backlog B7)
        it('forgets a token the service rejects, and hides the app bar', async () => {
            serviceAnswers();
            authenticationApi.verifyActorToken.mockResolvedValue(false);
            store = storeWith('a-token');
            store.$patch({ showAppBar: true });

            await store.verifyToken();

            expect(store.isAuthenticated).toBe(false);
            expect(localStorage.getItem(tokensKey)).toBeNull();
            expect(store.showAppBar).toBe(false);
        });

        it('is not authenticated, without asking the service, when there is no token', async () => {
            await store.verifyToken();

            expect(store.isAuthenticated).toBe(false);
            expect(authenticationApi.verifyActorToken).not.toHaveBeenCalled();
        });

        describe('of a PKCE sign-in', () => {
            async function signedInWithPkce(...answers) {
                const fetch = serviceAnswers({ body: issued(1) }, ...answers);
                await store.startSignOn();
                const request = Object.fromEntries(new URLSearchParams(window.location.hash.split('?')[1]));
                await store.completeSignOn(`?code=a-code&state=${request.state}`);
                // as on a reload: a new store, and no app bar yet
                setActivePinia(createPinia());
                store = useAuthenticationStore();
                return fetch;
            }

            afterEach(() => {
                vi.unstubAllGlobals();
                sessionStorage.clear();
                window.history.replaceState({}, '', '/');
            });

            it('verifies its token, and shows the app bar', async () => {
                authenticationApi.verifyActorToken.mockResolvedValue(true);
                await signedInWithPkce();
                expect(store.showAppBar).toBe(false);

                await store.verifyToken();

                expect(authenticationApi.verifyActorToken).toHaveBeenCalledWith('actor-token-1');
                expect(store.isAuthenticated).toBe(true);
                expect(store.showAppBar).toBe(true);
            });

            // A refused refresh is a sign-out, but feral being away is not
            it('keeps the tokens when the service can\'t refresh an expired token now', async () => {
                await signedInWithPkce(new TypeError('fetch failed'), { body: issued(2) });
                vi.advanceTimersByTime(900 * 1000);

                await store.verifyToken();

                expect(store.isAuthenticated).toBe(false);
                expect(authenticationApi.verifyActorToken).not.toHaveBeenCalled();
                expect(await currentToken()).toBe('actor-token-2');
            });
        });
    });

    describe('logout', () => {
        afterEach(() => {
            vi.unstubAllGlobals();
            sessionStorage.clear();
            window.history.replaceState({}, '', '/');
        });

        it("ends the sign-in at the service's /revoke, forgets the tokens, and logs out locally", async () => {
            const fetch = serviceAnswers({ body: issued(1) });
            await store.startSignOn();
            const request = Object.fromEntries(new URLSearchParams(window.location.hash.split('?')[1]));
            await store.completeSignOn(`?code=a-code&state=${request.state}`);

            await store.logout();

            expect(formsSentTo(fetch, '/revoke')).toEqual([
                { token: 'refresh-token-1', token_type_hint: 'refresh_token', client_id: 'test-application-id' },
            ]);
            expect(await currentToken()).toBeNull();
            expect(store.isAuthenticated).toBe(false);
            expect(store.showAppBar).toBe(false);
            expect(messages()).toEqual([]);
        });

        // signOut never rejects, so there is nothing to warn of
        it("still logs out locally, saying nothing, when the service can't be reached", async () => {
            vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
            store = storeWith('a-token');
            store.$patch({ isAuthenticated: true, showAppBar: true });

            await expect(store.logout()).resolves.toBeUndefined();

            expect(localStorage.getItem(tokensKey)).toBeNull();
            expect(store.isAuthenticated).toBe(false);
            expect(store.showAppBar).toBe(false);
            expect(messages()).toEqual([]);
        });
    });

    describe('tokenPresent', () => {
        afterEach(() => {
            vi.unstubAllGlobals();
        });

        it('is true when a sign-in is stored', async () => {
            store = storeWith('a-token');

            await expect(store.tokenPresent()).resolves.toBe(true);
        });

        it('is false when there is no sign-in', async () => {
            await expect(store.tokenPresent()).resolves.toBe(false);
        });

        it("is true when the service can't refresh a PKCE sign-in's token now", async () => {
            serviceAnswers({ body: issued(1) }, new TypeError('fetch failed'));
            await store.startSignOn();
            const request = Object.fromEntries(new URLSearchParams(window.location.hash.split('?')[1]));
            await store.completeSignOn(`?code=a-code&state=${request.state}`);
            vi.advanceTimersByTime(900 * 1000);

            await expect(store.tokenPresent()).resolves.toBe(true);
            sessionStorage.clear();
            window.history.replaceState({}, '', '/');
        });
    });

    describe('clearToken', () => {
        afterEach(() => {
            vi.unstubAllGlobals();
        });

        it("forgets the stored sign-in, and ends it at the service's /revoke", async () => {
            const fetch = serviceAnswers();
            store = storeWith('a-token');

            await store.clearToken();

            expect(localStorage.getItem(tokensKey)).toBeNull();
            expect(formsSentTo(fetch, '/revoke')).toEqual([
                { token: 'refresh-for-a-token', token_type_hint: 'refresh_token', client_id: 'test-application-id' },
            ]);
        });
    });

    // Single sign-on's exchange, retired with it
    it('has no authenticate action', () => {
        expect('authenticate' in store).toBe(false);
    });

    // Its actor getter read localStorage once and kept it, and nothing read
    // it: removed (backlog A5)
    it('has no actor getter', () => {
        expect('actor' in store).toBe(false);
    });
});

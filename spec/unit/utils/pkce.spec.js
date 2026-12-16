import {
    challengeFor, createState, createVerifier, rememberSignOnRequest, takeSignOnRequest,
} from '@/utils/pkce';

describe('pkce', () => {
    afterEach(() => {
        sessionStorage.clear();
    });

    describe('challengeFor', () => {
        // RFC 7636, Appendix B
        it("gives the RFC's S256 challenge for the RFC's verifier", async () => {
            expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'))
                .toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
        });
    });

    describe('createVerifier', () => {
        // RFC 7636: 43 to 128 unreserved characters
        it('makes 43 base64url characters', () => {
            expect(createVerifier()).toMatch(/^[A-Za-z0-9_-]{43}$/);
        });

        it('makes a new one each time', () => {
            expect(createVerifier()).not.toBe(createVerifier());
        });
    });

    describe('createState', () => {
        it('makes a new base64url value each time', () => {
            const state = createState();

            expect(state).toMatch(/^[A-Za-z0-9_-]{22}$/);
            expect(createState()).not.toBe(state);
        });
    });

    describe('takeSignOnRequest', () => {
        beforeEach(() => {
            rememberSignOnRequest({ verifier: 'the-verifier', state: 'the-state' });
        });

        it('gives the verifier for the state the request sent', () => {
            expect(takeSignOnRequest('the-state')).toBe('the-verifier');
        });

        it('gives it once', () => {
            takeSignOnRequest('the-state');

            expect(takeSignOnRequest('the-state')).toBeNull();
        });

        // An answer to a request another page started: a forged callback
        it('gives nothing for another state, and forgets the request', () => {
            expect(takeSignOnRequest('another-state')).toBeNull();
            expect(takeSignOnRequest('the-state')).toBeNull();
        });

        it('gives nothing for no state', () => {
            expect(takeSignOnRequest(undefined)).toBeNull();
        });

        it('gives nothing when this tab started no sign-on', () => {
            sessionStorage.clear();

            expect(takeSignOnRequest('the-state')).toBeNull();
        });

        it('gives nothing for a stored request that is not JSON', () => {
            sessionStorage.setItem('sign-on-request', 'not json');

            expect(takeSignOnRequest('the-state')).toBeNull();
        });
    });
});

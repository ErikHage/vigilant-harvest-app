// The app's half of signing on with PKCE (RFC 7636): a secret verifier that
// only this tab knows, the challenge the portal sees in its place, and a
// state that ties the answer to the request. The request is kept through the
// round trip to feral-authentication in sessionStorage, which is per tab and
// per origin, as the destination is (sign-on-destination.js).

const requestKey = 'sign-on-request';

const base64url = bytes => btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const randomBase64url = length => base64url(crypto.getRandomValues(new Uint8Array(length)));

// 32 random bytes: 43 characters, the shortest verifier RFC 7636 allows
export const createVerifier = () => randomBase64url(32);

export const createState = () => randomBase64url(16);

// The S256 challenge: BASE64URL(SHA-256(verifier))
export async function challengeFor(verifier) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    return base64url(new Uint8Array(digest));
}

export function rememberSignOnRequest({ verifier, state }) {
    sessionStorage.setItem(requestKey, JSON.stringify({ verifier, state }));
}

/**
 * The verifier of the request this tab made, once, and only when `state` is
 * the one it sent: an answer to another request, or to none, gets null. The
 * request is forgotten as it's read, either way, so a code can't be redeemed
 * with it twice.
 */
export function takeSignOnRequest(state) {
    let request = null;
    try {
        request = JSON.parse(sessionStorage.getItem(requestKey));
    } catch {
        // stored by something else: no request
    }
    sessionStorage.removeItem(requestKey);

    const matches = typeof request?.verifier === 'string' && typeof state === 'string' && request.state === state;
    return matches ? request.verifier : null;
}

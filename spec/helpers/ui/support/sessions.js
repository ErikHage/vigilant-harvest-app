import { applicationId, gardener } from '../setup/config';
import { login, logout, revoke } from './service-client';

// Where the app keeps a sign-in in the browser's localStorage. Re-declared,
// not imported: a single sign-on's actor token is the app's, and a PKCE
// sign-in's tokens are @feral-auth/pkce-client's, as JSON
export const SSO_TOKEN_KEY = 'vigilant-token';
const PKCE_TOKENS_KEY = `@feral-auth/pkce-client:tokens:${applicationId}`;

/**
 * Ends whatever sign-in the app keeps in `page`'s localStorage, in feral: a
 * single sign-on's session at /logout, a PKCE sign-in's at /revoke. Best
 * effort: the page may be closed, or elsewhere, and a session already ended
 * is refused (401).
 */
export async function endSignInsIn(page) {
    let kept;
    try {
        kept = await page.evaluate(
            ([ssoKey, pkceKey]) => ({ sso: localStorage.getItem(ssoKey), pkce: localStorage.getItem(pkceKey) }),
            [SSO_TOKEN_KEY, PKCE_TOKENS_KEY],
        );
    } catch {
        // no page to read it from, or not the app's origin
        return;
    }
    if (kept.sso) {
        await logout(kept.sso);
    }
    if (kept.pkce) {
        let refreshToken;
        try {
            refreshToken = JSON.parse(kept.pkce).refreshToken;
        } catch {
            // not the client's tokens: nothing to end
        }
        if (typeof refreshToken === 'string') {
            await revoke(refreshToken);
        }
    }
}

/**
 * Runs `work(token)` in a session of its own, as the user with
 * `credentials`, and ends the session after, so the suite's own calls leave
 * none behind in feral.
 *
 * Resolves to what `work` returns, or to `{ error }` naming why no session
 * could be had. Never throws for the login: the caller decides what that
 * means, as with the service client.
 */
export async function inSessionOf({ username, password }, work) {
    const session = await login(username, password);
    const token = session.body?.token;

    if (typeof token !== 'string') {
        return { error: `couldn't log in as ${username} (${session.error ?? `status ${session.status}`})` };
    }
    try {
        return await work(token);
    } finally {
        await logout(token);
    }
}

/** `inSessionOf`, as the gardener from .env.ui: for arranging, cleanup and the checks. */
export const asGardener = work => inSessionOf(gardener, work);

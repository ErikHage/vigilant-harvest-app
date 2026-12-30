import { applicationId, gardener } from '../setup/config';
import { login, logout, revoke, verify } from './service-client';

// Where @feral-auth/pkce-client keeps the app's sign-in in the browser's
// localStorage, as JSON. Re-declared, not imported
export const PKCE_TOKENS_KEY = `@feral-auth/pkce-client:tokens:${applicationId}`;

/**
 * The app's sign-in in `page`, as the client keeps it: `{ accessToken,
 * refreshToken, expiresAt }`, or undefined when there is none, or no page to
 * read it from.
 */
export async function signInIn(page) {
    let kept;
    try {
        kept = await page.evaluate(key => localStorage.getItem(key), PKCE_TOKENS_KEY);
    } catch {
        // no page to read it from, or not the app's origin
        return undefined;
    }
    try {
        const tokens = JSON.parse(kept);
        return typeof tokens?.refreshToken === 'string' ? tokens : undefined;
    } catch {
        // not the client's tokens
        return undefined;
    }
}

/**
 * Ends the sign-in the app keeps in `page`'s localStorage, in feral, at
 * /revoke, which ends its session too. Best effort: the page may be closed,
 * or elsewhere, and /revoke answers 200 for any token.
 */
export async function endSignInsIn(page) {
    const tokens = await signInIn(page);
    if (tokens !== undefined) {
        await revoke(tokens.refreshToken);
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

/**
 * The id feral knows the user with `credentials` by, as `{ userId }`, or
 * `{ error }` naming why it couldn't be had.
 */
export const userIdOf = credentials => inSessionOf(credentials, async token => {
    const verified = await verify(token);
    const userId = verified.body?.userId;

    return typeof userId === 'string' ? { userId } : {
        error: `feral didn't say who ${credentials.username} is (${verified.error ?? `status ${verified.status}`})`,
    };
});

/** `inSessionOf`, as the gardener from .env.ui: for arranging, cleanup and the checks. */
export const asGardener = work => inSessionOf(gardener, work);

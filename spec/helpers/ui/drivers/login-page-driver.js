import { expectEventually, expectThat, expectUrl, expectVisible } from './assertions';
import { messageSays } from './messages';
import { createRoutedPageDriver } from './routed-page-driver';
import { openPath, urlOf } from './urls';
import { authAppUrl } from '../setup/config';
import { signInIn, userIdOf } from '../support/sessions';
import { authorize, logInToPortal, logout, verify } from '../support/service-client';
import { status } from '../support/status-codes';

// feral's /authorize page, with the app's PKCE request in its query
const isFeralAuthorize = url => url.href.startsWith(`${authAppUrl}authorize?`);

// How feral's applications page names itself on its links: its URL, as `iss`.
// Re-declared, not taken from the app's configuration
const portalAsIssuer = `iss=${encodeURIComponent(authAppUrl.replace(/\/$/, ''))}`;

/**
 * The login page, as Playwright sees it: the app's root, with one SSO button,
 * which sends the browser to feral's sign-in. A sign-on comes back to the
 * app's callback, with a code that the app redeems.
 */
export function createLoginPageDriver(page, serviceCalls) {
    const ssoButton = page.getByRole('main').getByRole('button', { name: 'SSO' });
    // The sign-in the browser kept before the portal sent someone, to ask feral about after
    let earlier;

    /**
     * Opens the app at `path`, and answers its trip to feral's /authorize as
     * `username` would: logs in to feral, and asks it for a code for the
     * app's request. Resolves to that feral session's token, left open as a
     * person's portal session is while they use the app: feral ends the
     * app's sign-in with the session that asked for it. Ends it itself when
     * feral gives no code.
     */
    async function signOnAs({ username, password }, path, what) {
        let answer;
        let session;

        await page.route(isFeralAuthorize, async route => {
            const query = Object.fromEntries(new URL(route.request().url()).searchParams);
            const loggedIn = await logInToPortal(username, password);
            session = loggedIn.body?.token;
            if (typeof session !== 'string') {
                session = undefined;
                answer = { error: `couldn't log in as ${username} (${loggedIn.error ?? `status ${loggedIn.status}`})` };
            } else {
                answer = await authorize(session, query);
            }
            const redirectUrl = answer.status === 200 ? answer.body?.redirectUrl : undefined;
            if (typeof redirectUrl !== 'string' && session !== undefined) {
                await logout(session);
                session = undefined;
            }

            await (typeof redirectUrl === 'string'
                ? route.fulfill({ status: 302, headers: { location: redirectUrl } })
                : route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>No code</title>' }));
        }, { times: 1 });
        await openPath(page, path);

        await expectEventually(() => answer !== undefined,
            "the app's landing page to send the browser to feral's /authorize", what);
        expectThat(answer.error === undefined, 'to log in to feral', answer.error, what);
        expectThat(answer.status === 200 && typeof answer.body?.redirectUrl === 'string',
            'feral to answer 200 with a redirectUrl', `${answer.status} ${JSON.stringify(answer.body)}`, what);
        return session;
    }

    return {
        ...createRoutedPageDriver(page, {
            name: 'the login page',
            path: '',
            marker: main => main.getByRole('button', { name: 'SSO' }),
        }),

        /**
         * Signs on as `username`, playing feral's /authorize page: opens the
         * app's landing page, which starts the app's PKCE request; answers the
         * browser's trip to feral with a code that feral issues for that
         * request, in a feral session of the user's; and sends the browser
         * back to the app's callback, which redeems the code. Every step but
         * feral's page is the app's own. Returns the feral session's token,
         * for the caller to end once the test is done with the sign-in.
         */
        async logIn(credentials) {
            return signOnAs(credentials, 'landing', `signing on as ${credentials.username}`);
        },

        /**
         * `logIn`, as when feral's applications page sends `username` to the
         * app: its link names the portal as `iss`. Keeps the sign-in the
         * browser had before, for `earlierSignInEnded`.
         */
        async arriveFromThePortalAs(credentials) {
            earlier = await signInIn(page);
            return signOnAs(credentials, `landing?${portalAsIssuer}`,
                `signing on as ${credentials.username} from feral's applications page`);
        },

        /**
         * Once the app shows a page: the sign-in the browser keeps is the
         * user's with `credentials`, as feral says. The app bar names no one.
         */
        async signedOnAs(credentials) {
            const what = `checking the app is signed on as ${credentials.username}`;
            const kept = await signInIn(page);

            expectThat(kept !== undefined, 'a sign-in kept in the browser', 'none', what);
            const { userId, error } = await userIdOf(credentials);
            expectThat(error === undefined, `to learn ${credentials.username}'s id from feral`, error, what);
            const verified = await verify(kept.accessToken);
            expectThat(verified.status === status.ok && verified.body?.userId === userId,
                `feral to say the sign-in is ${credentials.username}'s (${userId})`,
                verified.error ?? `${verified.status} ${JSON.stringify(verified.body)}`, what);
        },

        /**
         * After `arriveFromThePortalAs`, once the app shows a page: feral now
         * refuses the access token of the sign-in the browser had before (401).
         */
        async earlierSignInEnded() {
            const what = 'checking the sign-in from before the portal sent someone was ended';

            expectThat(earlier !== undefined, 'a sign-in in the browser before', 'none', what);
            const verified = await verify(earlier.accessToken);
            expectThat(verified.status === status.unauthorized, "feral to refuse the earlier sign-in's access token (401)",
                verified.error ?? verified.status, what);
        },

        /**
         * The sign-on card's title and SSO button are centred in it: each
         * one's middle within a pixel of the card's. The title is measured by
         * its text, since its element spans the card.
         */
        async centresSignOn() {
            const what = 'the login page\'s sign-on card';

            await expectVisible(ssoButton, what);
            const middles = await page.locator('.fr-card.sso-card').evaluate(card => {
                const middle = box => (box.left + box.right) / 2;
                const text = document.createRange();
                text.selectNodeContents(card.querySelector('h2'));
                return {
                    card: middle(card.getBoundingClientRect()),
                    title: middle(text.getBoundingClientRect()),
                    button: middle(card.querySelector('button').getBoundingClientRect()),
                };
            });
            const centred = Math.abs(middles.title - middles.card) <= 1 && Math.abs(middles.button - middles.card) <= 1;
            expectThat(centred, 'the title and the button centred in the card', JSON.stringify(middles), what);
        },

        /** Clicks SSO, which sends the browser to feral's login page. */
        async chooseSso() {
            await ssoButton.click();
        },

        /** Opens the app's landing page, where feral's applications page links. */
        async arriveFromThePortal() {
            await openPath(page, 'landing');
        },

        /**
         * After the service refused the token (401) on a page's load: back
         * here, saying the sign-in ended. The toast fades, so this follows
         * the step that made the call.
         */
        async endedSignInSaysWhy() {
            const what = 'a call the service refuses as unauthorized';
            const refused = () => serviceCalls.wereAnswered('GET', /\/vigilant-harvest-service\//, status.unauthorized);

            await expectEventually(refused, 'the service to refuse the token (401)', what);
            await expectUrl(page, urlOf(''), what);
            await expectVisible(ssoButton, what);
            await messageSays(page, 'Your sign-in ended. Sign in again', what);
        },
    };
}

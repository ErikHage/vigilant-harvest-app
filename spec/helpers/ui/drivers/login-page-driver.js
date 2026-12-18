import { expectEventually, expectThat, expectUrl, expectVisible } from './assertions';
import { messageSays } from './messages';
import { createRoutedPageDriver } from './routed-page-driver';
import { openPath, urlOf } from './urls';
import { inSessionOf } from '../support/sessions';
import { signOnRedirect } from '../support/service-client';
import { status } from '../support/status-codes';

const ssoExecute = /\/tokens\/sso\/execute$/;

/**
 * The login page, as Playwright sees it: the app's root, with one SSO button,
 * which sends the browser to feral's login page. A sign-on comes back to
 * `landing?sso=<token>`, which exchanges the token and goes on.
 */
export function createLoginPageDriver(page, serviceCalls) {
    const ssoButton = page.getByRole('main').getByRole('button', { name: 'SSO' });

    return {
        ...createRoutedPageDriver(page, {
            name: 'the login page',
            path: '',
            marker: main => main.getByRole('button', { name: 'SSO' }),
        }),

        /**
         * Signs on as `username`, as feral's login page would: a session for the
         * app, whose single sign-on token the browser brings to the landing
         * page. The token comes from the redirect feral answers with; its host
         * isn't used, so the app's registered URL doesn't matter here.
         */
        async logIn({ username, password }) {
            const what = `signing on as ${username}`;

            const redirect = await inSessionOf({ username, password }, token => signOnRedirect(token));
            expectThat(redirect.error === undefined, 'to log in to feral', redirect.error, what);
            expectThat(redirect.status === 200 && typeof redirect.body?.redirectUrl === 'string',
                'feral to answer 200 with a redirectUrl', `${redirect.status} ${JSON.stringify(redirect.body)}`, what);
            const ssoToken = new URL(redirect.body.redirectUrl.trim()).searchParams.get('sso');
            expectThat(Boolean(ssoToken), 'the redirectUrl to carry ?sso=', redirect.body.redirectUrl, what);

            await openPath(page, `landing?sso=${encodeURIComponent(ssoToken)}`);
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

        /** Brings `token` to the landing page, as if feral had sent the browser there with it. */
        async logInWithToken(token) {
            await openPath(page, `landing?sso=${encodeURIComponent(token)}`);
        },

        /**
         * After a refused token: back on the login page, saying the token was
         * refused. The alert fades after three seconds, so this follows the
         * step straight away.
         */
        async refusedSignOnSaysWhy() {
            const what = 'signing on with a token feral refuses';
            const refused = () => serviceCalls.wereRefused('POST', ssoExecute);

            await expectEventually(refused, 'feral to refuse the token', what);
            await expectUrl(page, urlOf(''), what);
            await expectVisible(ssoButton, what);
            // The authentication store's toast for a token feral refuses
            await messageSays(page, 'error authenticating sso token', what);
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

        /**
         * The login page, sent here from `path` by the route guard. Where the
         * visit was going is kept out of sight, in the tab's sessionStorage;
         * signing on in this tab shows whether it was kept (backlog A9).
         */
        async isShownToReturnTo(path) {
            const what = `visiting ${path} without signing on`;

            await expectUrl(page, urlOf(''), what);
            await expectVisible(ssoButton, what);
        },
    };
}

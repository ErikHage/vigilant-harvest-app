import { expectEventually, expectThat, expectUrl, expectVisible } from './assertions';
import { messageSays } from './messages';
import { createRoutedPageDriver } from './routed-page-driver';
import { openPath, urlOf } from './urls';
import { authAppUrl } from '../setup/config';
import { inSessionOf } from '../support/sessions';
import { authorize } from '../support/service-client';
import { status } from '../support/status-codes';

// feral's /authorize page, with the app's PKCE request in its query
const isFeralAuthorize = url => url.href.startsWith(`${authAppUrl}authorize?`);

/**
 * The login page, as Playwright sees it: the app's root, with one SSO button,
 * which sends the browser to feral's sign-in. A sign-on comes back to the
 * app's callback, with a code that the app redeems.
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
         * Signs on as `username`, playing feral's /authorize page: opens the
         * app's landing page, which starts the app's PKCE request; answers the
         * browser's trip to feral with a code that feral issues for that
         * request, in a session of its own; and sends the browser back to the
         * app's callback, which redeems the code. Every step but feral's page
         * is the app's own.
         */
        async logIn({ username, password }) {
            const what = `signing on as ${username}`;
            let answer;

            await page.route(isFeralAuthorize, async route => {
                const query = Object.fromEntries(new URL(route.request().url()).searchParams);
                answer = await inSessionOf({ username, password }, token => authorize(token, query));
                const redirectUrl = answer.status === 200 ? answer.body?.redirectUrl : undefined;

                await (typeof redirectUrl === 'string'
                    ? route.fulfill({ status: 302, headers: { location: redirectUrl } })
                    : route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>No code</title>' }));
            }, { times: 1 });
            await openPath(page, 'landing');

            await expectEventually(() => answer !== undefined,
                "the app's landing page to send the browser to feral's /authorize", what);
            expectThat(answer.error === undefined, 'to log in to feral', answer.error, what);
            expectThat(answer.status === 200 && typeof answer.body?.redirectUrl === 'string',
                'feral to answer 200 with a redirectUrl', `${answer.status} ${JSON.stringify(answer.body)}`, what);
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

import { expectThat, expectUrl, expectVisible } from './assertions';
import { escaped } from './urls';
import { applicationId, authAppUrl } from '../setup/config';

/**
 * feral-authentication's login page, as Playwright sees it, opened by the
 * app's SSO button for the app's application. Only what signing on needs.
 */
export function createFeralLoginPageDriver(page) {
    const main = page.getByRole('main');
    const submitButton = main.getByRole('button', { name: 'Submit' });

    return {
        /**
         * Opened for the app: feral's guard sent the app's PKCE request here,
         * to carry on with once logged in. The request names the app's
         * application, and sends a challenge in place of the verifier.
         */
        async isShownForTheApp() {
            const what = "showing feral's login page, to sign on to the app";

            await expectUrl(page, new RegExp(`^${escaped(authAppUrl)}login\\?redirect=`), what);
            await expectVisible(submitButton, what);
            const redirect = new URL(page.url()).searchParams.get('redirect');
            const request = new URL(redirect, authAppUrl);
            const sent = Object.fromEntries(request.searchParams);
            expectThat(request.pathname.endsWith('/authorize') && sent.client_id === applicationId
                && sent.response_type === 'code' && sent.code_challenge_method === 'S256'
                && /^[A-Za-z0-9_-]{43}$/.test(sent.code_challenge ?? '') && Boolean(sent.state)
                && !('code_verifier' in sent),
            `feral to carry on to /authorize, for application ${applicationId}, with an S256 challenge and a state`,
            redirect, what);
        },

        /** Types the credentials and submits; where that leads is the destination's to check. */
        async logIn({ username, password }) {
            // Each field's label is repeated inside it, so its name reads twice
            await main.getByRole('textbox', { name: /^Username/ }).fill(username);
            await main.getByRole('textbox', { name: /^Password/ }).fill(password);
            await submitButton.click();
        },
    };
}

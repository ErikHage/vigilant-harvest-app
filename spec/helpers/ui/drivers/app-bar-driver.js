import { expectEventually, expectText, expectThat, expectVisible } from './assertions';
import { status } from '../support/status-codes';
import { revoke, verify } from '../support/service-client';
import { PKCE_TOKENS_KEY, signInIn } from '../support/sessions';

const revokeCall = /\/revoke$/;

/**
 * The bar across the top of every page, as Playwright sees it: FrAppShell's
 * toolbar once someone is signed on, FrAppFrame's name and theme menu
 * otherwise. Signed
 * on, it shows the chosen year in its middle, and Logout is in the user's
 * menu, behind their initials. The Menu button that `nav` presses on a phone
 * is here too.
 */
export function createAppBarDriver(page, serviceCalls) {
    const bar = page.getByRole('banner');
    const userMenuButton = bar.getByRole('button', { name: /^Account: / });
    const logoutItem = page.locator('.fr-app-user-menu').getByText('Logout', { exact: true });
    // Text, with no role: the year has its own class
    const year = bar.locator('.planting-year');
    const anyControl = bar.getByRole('link').or(bar.getByRole('button'));
    const themeMenuButton = bar.getByRole('button', { name: 'Theme', exact: true });
    // The sign-in the last logout ended, to ask feral about after
    let loggedOut;

    return {
        async logOut() {
            loggedOut = await signInIn(page);
            await userMenuButton.click();
            await logoutItem.click();
        },

        /**
         * Ends the browser's sign-in in feral, at /revoke, which ends its
         * session too, then leaves in its place an access token feral never
         * issued. The service checks a token itself, so the ended session's
         * token would still pass until it expired; the made-up one stands in
         * for it, expired.
         */
        async loseSignIn() {
            const what = 'ending the sign-in without telling the app';

            const tokens = await signInIn(page);
            expectThat(tokens !== undefined, 'a sign-in in the browser', 'none', what);
            const ended = await revoke(tokens.refreshToken);
            expectThat(ended.status === status.ok, 'feral to end the sign-in (200)',
                ended.error ?? `${ended.status} ${JSON.stringify(ended.body)}`, what);
            await page.evaluate(([key, kept]) => localStorage.setItem(key, kept),
                [PKCE_TOKENS_KEY, JSON.stringify({ ...tokens, accessToken: 'ui-made-up-expired-token' })]);
        },

        /**
         * After logging out, once the login page shows: one call reached
         * feral's /revoke, and feral now refuses the access token the sign-in
         * had (401), so its session is over. The app goes to the login page
         * only once its logout is done, so that page showing is the point to
         * read it once.
         */
        async logoutEndsTheSession() {
            const what = 'logging out';

            await expectVisible(bar, what);
            expectThat(loggedOut !== undefined, 'a sign-in in the browser before logging out', 'none', what);
            await expectEventually(() => serviceCalls.wereAnswered('POST', revokeCall, status.ok),
                "feral's /revoke to answer (200)", what);
            const made = serviceCalls.countMade('POST', revokeCall);
            expectThat(made === 1, 'one /revoke call to feral', `${made} made`, what);
            const verified = await verify(loggedOut.accessToken);
            expectThat(verified.status === status.unauthorized, "feral to refuse the sign-in's access token (401)",
                verified.error ?? verified.status, what);
        },

        /** The bar names `plantingYear` as the year being worked on. */
        async showsYear(plantingYear) {
            await expectText(year, String(plantingYear), `showing ${plantingYear} as the year`);
        },

        /**
         * Signed out: the app's name, Feral over Vigilant Harvest, and the
         * theme menu as its one link or button. Reads the controls once,
         * without retrying: a retrying check would pass while the page is
         * still rendering. Call it after a step that proves the page has
         * settled.
         */
        async offersOnlyTheThemeMenu() {
            const what = `the app bar, signed out, ${page.viewportSize()?.width}px wide`;

            await expectText(bar, /^\s*Feral\s*Vigilant Harvest\s*$/, what);
            const count = await anyControl.count();
            const themeMenus = await themeMenuButton.count();
            expectThat(count === 1 && themeMenus === 1, 'the theme menu alone',
                `${count} links or buttons, ${themeMenus} of them the theme menu`, what);
        },
    };
}

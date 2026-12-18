import { expectEventually, expectText, expectThat, expectVisible } from './assertions';
import { messageSaying } from './messages';
import { status } from '../support/status-codes';
import { logout as endSession } from '../support/service-client';
import { SSO_TOKEN_KEY } from '../support/sessions';

const logout = /\/logout$/;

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

    return {
        async logOut() {
            await userMenuButton.click();
            await logoutItem.click();
        },

        /**
         * Ends the browser's single sign-on session in feral, then leaves in
         * the app's key a token feral never issued. The service checks a
         * token itself, so the ended session's token would still pass until
         * it expired; the made-up one stands in for it, expired.
         */
        async loseSignIn() {
            const what = 'ending the sign-in without telling the app';

            const token = await page.evaluate(key => localStorage.getItem(key), SSO_TOKEN_KEY);
            expectThat(Boolean(token), 'a single sign-on token in the browser', 'none', what);
            const ended = await endSession(token);
            expectThat(ended.status === status.noContent, 'feral to end the session (204)',
                ended.error ?? `${ended.status} ${JSON.stringify(ended.body)}`, what);
            await page.evaluate(([key, madeUp]) => localStorage.setItem(key, madeUp),
                [SSO_TOKEN_KEY, 'ui-made-up-expired-token']);
        },

        /**
         * After logging out, once the login page shows: one call reached feral
         * to end the session, feral ended it (204), and the page says nothing
         * of a failure. The app goes to the login page only once its logout
         * is done, so that page showing is the point to read it once.
         */
        async logoutEndsTheSession() {
            const what = 'logging out';

            await expectVisible(bar, what);
            await expectEventually(() => serviceCalls.wereAnswered('POST', logout, status.noContent),
                'feral to end the session (204)', what);
            const made = serviceCalls.countMade('POST', logout);
            expectThat(made === 1, 'one logout call to feral', `${made} made`, what);
            const failures = await messageSaying(page, 'error logging out').count();
            expectThat(failures === 0, 'no "error logging out"', `${failures} shown`, what);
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

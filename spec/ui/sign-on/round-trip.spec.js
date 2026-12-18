import { test } from '../../helpers/ui/ui-test';

// The whole round trip, as a person signs on: feral's /authorize and login
// page, and back to the app's callback with a code, which the app redeems for
// a token. That's the authorization code flow with PKCE. It needs feral's app
// running too (UI_AUTH_APP_URL), and the redirect URI feral has registered for
// the app to be its callback page. Every other test signs on with
// loginPage.logIn, which skips feral's pages.

test.describe('Signing on through feral', () => {
    test('goes from the SSO button, through feral\'s login page, to the dashboard', async ({
        loginPage, feralLoginPage, dashboardPage,
    }) => {
        await loginPage.open();
        await loginPage.checkIsShown();

        await loginPage.chooseSso();
        await feralLoginPage.checkIsShownForTheApp();
        await feralLoginPage.logIn('user: gardener');

        await dashboardPage.checkIsShown();
    });

    // Signing on returns to where the visit was going (backlog A9)
    test('goes back to the page the visit was going to', async ({ feralLoginPage, plotsPage }) => {
        await plotsPage.open();
        await feralLoginPage.checkIsShownForTheApp();

        await feralLoginPage.logIn('user: gardener');

        await plotsPage.checkIsShown();
    });

    // As from feral's applications page, which links to the landing page.
    // Logging out of the app leaves feral's own session open
    test('signs on from the landing page with no click while feral\'s session is open', async ({
        loginPage, feralLoginPage, dashboardPage,
    }) => {
        await loginPage.open();
        await loginPage.chooseSso();
        await feralLoginPage.checkIsShownForTheApp();
        await feralLoginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.appBar.logOut();
        await loginPage.checkIsShown();

        await loginPage.arriveFromThePortal();

        await dashboardPage.checkIsShown();
    });
});

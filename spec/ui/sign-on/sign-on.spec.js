import { test } from '../../helpers/ui/ui-test';

// Signing on with a token feral issues, brought to the app's landing page as
// feral's login page would bring it. The round trip through feral's own
// login page is 2.2's.

test.describe('Signing on', () => {
    test('lands on the dashboard', async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');

        await dashboardPage.checkIsShown();
    });

    test('stays signed on across a reload', async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();

        await dashboardPage.reload();

        await dashboardPage.checkIsShownAfterReload();
    });

    test('rejects a token feral never issued', async ({ loginPage }) => {
        await loginPage.logInWithToken('token: made-up');

        await loginPage.checkSignOnIsRejected();
    });
});

// The Fr card left them at its start (until the follow-ups of 2026-12-12)
test.describe('The login page', () => {
    test('centres the sign-on card\'s title and button', async ({ loginPage }) => {
        await loginPage.open();
        await loginPage.checkIsShown();

        await loginPage.checkCentresSignOn();
    });

    test.describe('on a phone', () => {
        test.use({ viewport: { width: 390, height: 844 } });

        test('centres the sign-on card\'s title and button', async ({ loginPage }) => {
            await loginPage.open();
            await loginPage.checkIsShown();

            await loginPage.checkCentresSignOn();
        });
    });
});

test.describe('A sign-in that ends while the app is open', () => {
    test('signs out when the service refuses the token, and says why', async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();

        await dashboardPage.appBar.loseSignIn();
        await dashboardPage.nav.goTo('page: plots');

        await loginPage.checkSignInEndedSaysWhy();
    });

    test('comes back to the page after signing on again', async ({ loginPage, dashboardPage, plotsPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.appBar.loseSignIn();
        await dashboardPage.nav.goTo('page: plots');
        await loginPage.checkSignInEndedSaysWhy();

        await loginPage.logIn('user: gardener');

        await plotsPage.checkIsShown();
    });
});

test.describe('Logging out', () => {
    test('goes to the login page, and a later visit to the dashboard stays there', async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();

        await dashboardPage.appBar.logOut();
        await loginPage.checkIsShown();

        await dashboardPage.open();
        await loginPage.checkIsShown();
    });

    test('ends the session in feral', async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();

        await dashboardPage.appBar.logOut();
        await loginPage.checkIsShown();

        await dashboardPage.appBar.checkLogoutEndedTheSession();
    });
});

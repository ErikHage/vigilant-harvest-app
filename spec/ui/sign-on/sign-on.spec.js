import { test } from '../../helpers/ui/ui-test';

// Signing on from the app's landing page, as from feral's applications page:
// the app's PKCE request, a code feral issues for it, and the app's callback.
// The round trip through feral's own pages is round-trip.spec.js's.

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
});

// feral's applications page names itself as iss on its links, so the app
// signs on afresh: whoever the portal sent may not be whoever signed on
// before
test.describe('Opened from feral\'s applications page', () => {
    test('signs on as the user the portal sent, over another user\'s sign-in', async ({
        loginPage, dashboardPage,
    }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();

        await loginPage.arriveFromThePortalAs('user: other-gardener');

        await dashboardPage.checkIsShown();
        await loginPage.checkSignedOnAs('user: other-gardener');
    });

    test('ends the other user\'s sign-in', async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();

        await loginPage.arriveFromThePortalAs('user: other-gardener');
        await dashboardPage.checkIsShown();

        await loginPage.checkEarlierSignInEnded();
    });

    test('signs on afresh as the same user', async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();

        await loginPage.arriveFromThePortalAs('user: gardener');
        await dashboardPage.checkIsShown();

        await loginPage.checkSignedOnAs('user: gardener');
        await loginPage.checkEarlierSignInEnded();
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
    // Not signed on: the guard sends the visit to sign on with feral again
    test('goes to the login page, and a later visit to the dashboard goes to feral to sign on', async ({
        loginPage, dashboardPage, feralLoginPage,
    }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();

        await dashboardPage.appBar.logOut();
        await loginPage.checkIsShown();

        await dashboardPage.open();
        await feralLoginPage.checkIsShownForTheApp();
    });

    test('ends the sign-in in feral', async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();

        await dashboardPage.appBar.logOut();
        await loginPage.checkIsShown();

        await dashboardPage.appBar.checkLogoutEndedTheSession();
    });
});

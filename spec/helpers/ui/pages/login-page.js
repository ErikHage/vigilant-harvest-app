import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import { user } from '../params';
import { routedPageSteps, shellComponents } from './routed-page';

/** The login page, in words. Where a sign-on leads is checked by the destination page. */
export function createLoginPage(world, driver) {
    return {
        ...shellComponents(world),
        ...routedPageSteps(driver),

        /**
         * Signs on as `user` (the reserved `gardener`) from the app's landing
         * page: the app signs on with PKCE, and the driver plays feral's
         * /authorize page, skipping only feral's own pages. The user's feral
         * session stays open until the test ends.
         */
        async logIn(...args) {
            const params = parseDslArgs(args, { user: user() });

            world.keepSignOnSession(await driver.logIn(world.credentialsFor(params.user)));
        },

        /**
         * Signs on as `user` from feral's applications page, whose link
         * names the portal as `iss`, whoever the browser was signed on as
         * before. Where that leads is the destination's to check.
         */
        async arriveFromThePortalAs(...args) {
            const params = parseDslArgs(args, { user: user() });

            world.keepSignOnSession(await driver.arriveFromThePortalAs(world.credentialsFor(params.user)));
        },

        /** The app's sign-in is `user`'s, as feral says. Check a page is shown first. */
        async checkSignedOnAs(...args) {
            const params = parseDslArgs(args, { user: user() });

            await driver.signedOnAs(world.credentialsFor(params.user));
        },

        /**
         * After `arriveFromThePortalAs`: feral ended the sign-in the browser
         * had before. Check a page is shown first. No parameters.
         */
        async checkEarlierSignInEnded(...args) {
            parseDslArgs(args, {});

            await driver.earlierSignInEnded();
        },

        /** The sign-on card's title and SSO button are centred in it. No parameters. */
        async checkCentresSignOn(...args) {
            parseDslArgs(args, {});

            await driver.centresSignOn();
        },

        /** Clicks SSO, to sign on through feral's login page. No parameters. */
        async chooseSso(...args) {
            parseDslArgs(args, {});

            await driver.chooseSso();
        },

        /**
         * Opens the app's landing page, as feral's applications page links to
         * it. Where that leads is the destination's to check. No parameters.
         */
        async arriveFromThePortal(...args) {
            parseDslArgs(args, {});

            await driver.arriveFromThePortal();
        },

        /**
         * The service refused the token on a call, so the app signed out and
         * came here, saying the sign-in ended. No parameters.
         */
        async checkSignInEndedSaysWhy(...args) {
            parseDslArgs(args, {});

            await driver.endedSignInSaysWhy();
        },
    };
}

import { chromium } from '@playwright/test';

import {
    appUrl, applicationId, authAppUrl, authServiceUrl, callers, callerSettings, envFileHint, gardener, serviceUrl,
    startHint,
} from './config';
import { createLoginPageDriver } from '../drivers/login-page-driver';
import { recordServiceCalls } from '../drivers/service-calls';
import { describeBlocked, guardNetwork, wiringHint } from '../support/network-guard';
import { checkForResidue } from '../support/residue';
import { health, listPlots, logout, pingAuth, probeApp } from '../support/service-client';
import { asGardener, endSignInsIn, userIdOf } from '../support/sessions';

/**
 * Preflight: checks the services, the gardeners' logins and the app once,
 * before any test runs, and turns each way the suite can be misconfigured
 * into a message naming the fix, rather than a wall of identical timeouts.
 *
 * It returns the run's teardown, the residue check, rather than naming a
 * second file, so a failed preflight isn't followed by a teardown burying its
 * message.
 *
 * The suite never starts anything; ../start-vigilant-harvest.sh does.
 */

const describe = reply => reply.error || `status ${reply.status}`;

export default async function globalSetup() {
    for (const [name, { username, password }] of Object.entries(callers)) {
        if (!username || !password) {
            const settings = callerSettings[name];
            throw new Error(`${settings}_USERNAME and ${settings}_PASSWORD are not set. ${envFileHint}`);
        }
    }

    const auth = await pingAuth();
    if (auth.error) {
        throw new Error(`feral-authentication-service is not answering at ${authServiceUrl} (${auth.error}). ${startHint}`);
    }

    const service = await health();
    if (service.error || service.status !== 200) {
        throw new Error(`vigilant-harvest-service is not answering at ${serviceUrl} (${describe(service)}). ${startHint}`);
    }

    const userIds = new Map();
    for (const [name, credentials] of Object.entries(callers)) {
        const { userId, error } = await userIdOf(credentials);
        if (error) {
            throw new Error(`${error}. Check ${callerSettings[name]}_USERNAME and ${callerSettings[name]}_PASSWORD in `
                + 'spec/helpers/ui/.env.ui. A 403 means the user has no grant to the application '
                + '(UI_APPLICATION_ID): the service\'s acceptance README says how to give it one.');
        }
        userIds.set(name, userId);
    }
    if (new Set(userIds.values()).size < userIds.size) {
        throw new Error('UI_GARDENER_USERNAME and UI_GARDENER2_USERNAME in spec/helpers/ui/.env.ui are the same user. '
            + 'They must be two, for the specs of one user signing on over the other.');
    }

    const plots = await asGardener(token => listPlots(token));
    if (plots.error) {
        throw new Error(plots.error);
    }
    if (plots.status !== 200) {
        throw new Error(`vigilant-harvest-service refused the gardener's token (${describe(plots)}). `
            + 'Its FERAL_APPLICATION_ID (in its .env) must be UI_APPLICATION_ID, and its '
            + 'FERAL_AUTH_URL must reach feral, which it fetches the application\'s public keys from.');
    }

    const app = await probeApp(appUrl);
    if (app.error || app.status !== 200) {
        throw new Error(`the app is not answering at ${appUrl} (${describe(app)}). ${startHint}`);
    }

    await checkAppCallsTheServices();

    return checkForResidue;
}

/**
 * The checks above reach the services the suite was told about; the app in
 * the browser calls whichever ones it was built with. So sign on through the
 * page, and check where its calls went: the PKCE request to feral's
 * /authorize, the code's redemption at feral's /token, then the dashboard's
 * first load to the vigilant service. The network guard aborts any of them
 * before it leaves if it's going anywhere else.
 *
 * The code is issued locally, for a user that exists only locally, and is
 * good for one redemption, so a misdirected browser has nothing to use there.
 */
async function checkAppCallsTheServices() {
    const browser = await chromium.launch();
    // The feral session that asks for the app's sign-in, open until the end
    let signOnSession;

    try {
        const context = await browser.newContext();
        const guard = await guardNetwork(context);
        const page = await context.newPage();
        const serviceCalls = recordServiceCalls(page);
        const requestTo = (method, ending) => page.waitForRequest(
            request => request.method() === method && new URL(request.url()).pathname.endsWith(ending),
            { timeout: 15_000 },
        ).catch(() => undefined);
        const authorize = requestTo('GET', '/authorize');
        const redemption = requestTo('POST', '/token');
        const years = requestTo('GET', '/planting-years');

        let signOnFailure;
        try {
            signOnSession = await createLoginPageDriver(page, serviceCalls).logIn(gardener);
        } catch (err) {
            signOnFailure = err;
        }
        const authorized = await authorize;
        const redeemed = await redemption;
        const loaded = await years;

        if (guard.blocked.length > 0) {
            throw new Error(`${describeBlocked(guard.blocked)}${wiringHint}`);
        }
        if (!authorized) {
            throw new Error(`the app's landing page at ${appUrl}landing never sent the browser to feral's /authorize. `
                + 'Is UI_APP_URL vigilant-harvest-app?');
        }
        if (!authorized.url().startsWith(`${authAppUrl}authorize?`)) {
            throw new Error(`the app signs on at ${authorized.url()}, not at ${authAppUrl}authorize. ${wiringHint}`);
        }
        if (signOnFailure) {
            throw signOnFailure;
        }
        if (!redeemed) {
            throw new Error('feral issued a code, but the app never redeemed it at feral\'s /token. The app\'s '
                + `VITE_PKCE_REDIRECT_URI must be the redirect URI feral has registered for application ${applicationId}.`);
        }
        if (redeemed.url() !== `${authServiceUrl}/token`) {
            throw new Error(`the app redeems its code at ${redeemed.url()}, not at ${authServiceUrl}/token. ${wiringHint}`);
        }
        // Reaching feral isn't enough: if its CORS_ORIGINS doesn't list the app,
        // the browser hides the answer, and the sign-on fails
        const redemptionAnswer = await redeemed.response();
        if (!redemptionAnswer || redeemed.failure()) {
            const why = redeemed.failure()?.errorText ?? 'no response';
            throw new Error(`the browser couldn't read feral's answer to the sign-on (${why}). If it blocked it `
                + `for CORS, add ${new URL(appUrl).origin} to CORS_ORIGINS in feral-authentication-service's .env, `
                + 'and restart it.');
        }
        if (!loaded) {
            throw new Error(`signing on reached feral, which answered ${redemptionAnswer.status()}, but the dashboard `
                + 'never asked the service for the planting years.');
        }
        if (!loaded.url().startsWith(`${serviceUrl}/`)) {
            throw new Error(`the app reads the garden from ${loaded.url()}, not from ${serviceUrl}. ${wiringHint}`);
        }

        // Reaching the service isn't enough: if its CORS settings don't list the
        // app, the browser hides the answer
        const answer = await loaded.response();
        if (!answer || answer.status() !== 200 || loaded.failure()) {
            throw new Error(`the dashboard's call to ${loaded.url()} failed (${loaded.failure()?.errorText ?? answer?.status()}). `
                + `If the browser blocked it for CORS, let ${new URL(appUrl).origin} through in `
                + 'vigilant-harvest-service\'s settings, and restart it.');
        }

        await endSignInsIn(page);
    } finally {
        if (signOnSession !== undefined) {
            await logout(signOnSession);
        }
        await browser.close();
    }
}

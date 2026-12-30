import { createPkceClient } from "@feral-auth/pkce-client";

import {
    applicationId,
    feralAuthenticationAppUrl,
    feralAuthenticationServiceUrl,
    pkceRedirectUri,
} from "@/utils/constants";

let client;

// The app's PKCE client (@feral-auth/pkce-client). Made on first use, from the
// app's configuration, so that a module that only imports this does not need it
export function signOnClient() {
    client ??= createPkceClient({
        applicationId,
        redirectUri: pkceRedirectUri,
        authorizeUrl: `${feralAuthenticationAppUrl}/authorize`,
        tokenUrl: `${feralAuthenticationServiceUrl.v0}/token`,
        revokeUrl: `${feralAuthenticationServiceUrl.v0}/revoke`,
    });
    return client;
}

/**
 * Whether the portal sent this visit: its links name it as `iss`, as OIDC's
 * third-party initiated login does. Only feral's own portal counts, with or
 * without a trailing slash. `iss` carries no identity, so a forged one can
 * only start a sign-on, which returns whoever is signed in to the portal.
 */
export function sentByPortal(search) {
    const iss = new URLSearchParams(search).get('iss');
    const withoutSlash = url => url.replace(/\/$/, '');

    return iss !== null && typeof feralAuthenticationAppUrl === 'string'
        && withoutSlash(iss) === withoutSlash(feralAuthenticationAppUrl);
}

// The token to send, which the client refreshes before it expires. null when
// no one is signed on. Rejects when feral-authentication can't refresh an
// expired token now
export async function currentToken() {
    return await signOnClient().getAccessToken();
}

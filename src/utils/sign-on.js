import { createPkceClient } from "@feral-auth/pkce-client";

import storageUtils from "@/utils/storage-utils";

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

// The token to send: the PKCE sign-in's, which the client refreshes before it
// expires, else a single sign-on's. null when there is neither. Rejects when
// feral-authentication can't refresh an expired token now
export async function currentToken() {
    return await signOnClient().getAccessToken() ?? storageUtils.tryToLoadTokenFromStorage();
}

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
    });
    return client;
}

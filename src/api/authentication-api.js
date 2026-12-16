import axios from "axios";

import { withApiErrorHandling } from './error-handler';
import { feralAuthenticationServiceUrl, applicationId, pkceRedirectUri } from "@/utils/constants";

async function verifySsoToken(ssoToken) {
    try {
        const response = await axios.post(
            `${feralAuthenticationServiceUrl.v0}/tokens/sso/execute`,
            {
                applicationId,
                ssoToken,
            },
        );
        return response.data.token;
    } catch (err) {
        console.log('token is invalid');
        throw err;
    }
}

// Redeems a PKCE sign-on's code for an actor token. OAuth's token endpoint
// takes a form, which axios sends for URLSearchParams
async function exchangeCode(code, verifier) {
    const response = await axios.post(`${feralAuthenticationServiceUrl.v0}/token`, new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        client_id: applicationId,
        redirect_uri: pkceRedirectUri,
    }));
    return response.data.access_token;
}

async function verifyActorToken(actorToken) {
    try {
        await axios.post(`${feralAuthenticationServiceUrl.v0}/tokens/verify`, {}, {
            headers: {
                'x-feral-auth-token': actorToken,
            },
        });
    } catch {
        console.log('token is invalid');
        return false;
    }

    return true;
}

// Ends the session behind the token, in feral-authentication-service
async function logout(actorToken) {
    await axios.post(`${feralAuthenticationServiceUrl.v0}/logout`, {}, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
}

export default {
    verifySsoToken: withApiErrorHandling(verifySsoToken),
    exchangeCode: withApiErrorHandling(exchangeCode),
    verifyActorToken: withApiErrorHandling(verifyActorToken),
    logout: withApiErrorHandling(logout),
};
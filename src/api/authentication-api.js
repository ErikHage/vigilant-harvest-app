import axios from "axios";

import { withApiErrorHandling } from './error-handler';
import { feralAuthenticationServiceUrl } from "@/utils/constants";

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

export default {
    verifyActorToken: withApiErrorHandling(verifyActorToken),
};

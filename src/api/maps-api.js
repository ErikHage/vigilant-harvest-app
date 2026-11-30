import axios from "axios";

import { withApiErrorHandling } from './error-handler';
import { vigilantHarvestServiceUrl } from "@/utils/constants";

// Every map, with its own fields only: no plots
async function listMaps(actorToken) {
    const response = await axios.get(`${vigilantHarvestServiceUrl.v0}/maps`, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

export default {
    listMaps: withApiErrorHandling(listMaps),
};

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

// One map, with each plot placed on it: its position, whether it's turned,
// and its extents on the map after any turn (lengthOnMap, widthOnMap)
async function getMap(actorToken, mapId) {
    const response = await axios.get(`${vigilantHarvestServiceUrl.v0}/maps/${mapId}`, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

export default {
    listMaps: withApiErrorHandling(listMaps),
    getMap: withApiErrorHandling(getMap),
};

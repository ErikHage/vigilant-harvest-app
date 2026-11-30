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

// Creates a map with no plots on it: its name, description and size. The
// reply is the map, with its id
async function createMap(actorToken, map) {
    const response = await axios.post(`${vigilantHarvestServiceUrl.v0}/maps`, {
        name: map.name,
        description: map.description,
        lengthInInches: map.lengthInInches,
        widthInInches: map.widthInInches,
    }, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

export default {
    createMap: withApiErrorHandling(createMap),
    listMaps: withApiErrorHandling(listMaps),
    getMap: withApiErrorHandling(getMap),
};

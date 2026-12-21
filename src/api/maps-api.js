import axios from "axios";

import { withServiceErrorHandling } from './error-handler';
import { vigilantHarvestServiceUrl } from "@/utils/constants";

// The planting year's maps, with their own fields only: no plots
async function listMaps(actorToken, plantingYear) {
    const response = await axios.get(`${vigilantHarvestServiceUrl.v0}/maps`, {
        params: { plantingYear },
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

// Which map each placed plot is on in the planting year: every placement, as
// { plotId, mapId, mapName }, by map name. A plot on no map isn't in it
async function listPlacements(actorToken, plantingYear) {
    const response = await axios.get(`${vigilantHarvestServiceUrl.v0}/maps/placements`, {
        params: { plantingYear },
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

// Creates a map with no plots on it, in a planting year: its year, name,
// description and size. The year is fixed from then on. The reply is the map,
// with its id
async function createMap(actorToken, map) {
    const response = await axios.post(`${vigilantHarvestServiceUrl.v0}/maps`, {
        plantingYear: map.plantingYear,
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

// Saves a map's name, description and size, and replaces its whole layout
// with `plots`, each { plotId, x, y, rotated }: a plot left out is taken off
// the map. The reply is the map, with its plots
async function updateMap(actorToken, mapId, map) {
    const response = await axios.patch(`${vigilantHarvestServiceUrl.v0}/maps/${mapId}`, {
        name: map.name,
        description: map.description,
        lengthInInches: map.lengthInInches,
        widthInInches: map.widthInInches,
        plots: map.plots.map(({ plotId, x, y, rotated }) => ({ plotId, x, y, rotated })),
    }, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

// Deletes the map. The plots placed on it are taken off it, and kept
async function deleteMap(actorToken, mapId) {
    const response = await axios.delete(`${vigilantHarvestServiceUrl.v0}/maps/${mapId}`, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

export default {
    createMap: withServiceErrorHandling(createMap),
    deleteMap: withServiceErrorHandling(deleteMap),
    updateMap: withServiceErrorHandling(updateMap),
    listMaps: withServiceErrorHandling(listMaps),
    getMap: withServiceErrorHandling(getMap),
    listPlacements: withServiceErrorHandling(listPlacements),
};

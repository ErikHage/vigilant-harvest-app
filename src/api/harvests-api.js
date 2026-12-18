import axios from "axios";

import { withServiceErrorHandling } from './error-handler';
import { vigilantHarvestServiceUrl } from "@/utils/constants";

async function upsertHarvests(actorToken, harvests) {
    const response = await axios.put(`${vigilantHarvestServiceUrl.v0}/harvests`, { harvests }, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

async function fetchHarvestSummary(actorToken, plantingYear) {
    const response = await axios.get(`${vigilantHarvestServiceUrl.v0}/harvests/summary`, {
        params: {
            plantingYear,
        },
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

// filters narrow the year's harvests, as the service names them: { plantingId }
async function searchHarvests(actorToken, year, filters = {}) {
    const response = await axios.get(`${vigilantHarvestServiceUrl.v0}/harvests/search`, {
        params: { year, ...filters },
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

async function fetchHarvestStats(actorToken, year, statsType) {
    const response = await axios.get(
        `${vigilantHarvestServiceUrl.v0}/harvests/stats`,
        {
            params: { year, type: statsType },
            headers: {
                'x-feral-auth-token': actorToken,
            },
        });
    return response.data;
}

async function deleteHarvest(actorToken, harvestId) {
    const response = await axios.delete(`${vigilantHarvestServiceUrl.v0}/harvests/${harvestId}`, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

export default {
    upsertHarvests: withServiceErrorHandling(upsertHarvests),
    deleteHarvest: withServiceErrorHandling(deleteHarvest),
    fetchHarvestSummary: withServiceErrorHandling(fetchHarvestSummary),
    searchHarvests: withServiceErrorHandling(searchHarvests),
    fetchHarvestStats: withServiceErrorHandling(fetchHarvestStats),
};

import axios from "axios";

import {withServiceErrorHandling} from './error-handler';
import {vigilantHarvestServiceUrl} from "@/utils/constants";

async function upsertPlant(actorToken, plant) {
    const response = await axios.put(`${vigilantHarvestServiceUrl.v0}/plants`, plant, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

async function updatePlantScheduleAssignment(actorToken, plantId, scheduleAssignment) {
    const response = await axios.put(
        `${vigilantHarvestServiceUrl.v0}/plants/${plantId}/activity-schedules`,
        scheduleAssignment,
        {
            headers: {
                'x-feral-auth-token': actorToken,
            },
        });
    return response.data;
}

async function fetchPlants(actorToken) {
    const response = await axios.get(`${vigilantHarvestServiceUrl.v0}/plants`, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

async function fetchPlantById(actorToken, plantId) {
    const response = await axios.get(`${vigilantHarvestServiceUrl.v0}/plants/${plantId}`, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

async function deletePlantById(actorToken, plantId) {
    const response = await axios.delete(`${vigilantHarvestServiceUrl.v0}/plants/${plantId}`, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

async function createCategory(actorToken, category) {
    const response = await axios.post(`${vigilantHarvestServiceUrl.v0}/plant-categories`, category, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

async function createSubcategory(actorToken, subcategory) {
    const response = await axios.post(`${vigilantHarvestServiceUrl.v0}/plant-categories/${subcategory.categoryId}/plant-subcategories`, {
        subcategoryName: subcategory.subcategoryName,
    }, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

async function fetchPlantCategories(actorToken) {
    const response = await axios.get(`${vigilantHarvestServiceUrl.v0}/plant-categories`, {
        headers: {
            'x-feral-auth-token': actorToken,
        },
    });
    return response.data;
}

export default {
    upsertPlant: withServiceErrorHandling(upsertPlant),
    updatePlantScheduleAssignment: withServiceErrorHandling(updatePlantScheduleAssignment),
    fetchPlants: withServiceErrorHandling(fetchPlants),
    fetchPlantById: withServiceErrorHandling(fetchPlantById),
    deletePlantById: withServiceErrorHandling(deletePlantById),

    createCategory: withServiceErrorHandling(createCategory),
    createSubcategory: withServiceErrorHandling(createSubcategory),
    fetchPlantCategories: withServiceErrorHandling(fetchPlantCategories),
};

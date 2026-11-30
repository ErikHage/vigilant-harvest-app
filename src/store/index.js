import {defineStore} from 'pinia';

import storageUtils from "@/utils/storage-utils";

import authenticationApi from "@/api/authentication-api";
import plantsApi from "@/api/plants-api";
import plotsApi from "@/api/plots-api";
import mapsApi from "@/api/maps-api";
import plantingsApi from "@/api/plantings-api";
import harvestsApi from "@/api/harvests-api";
import journalApi from "@/api/journal-api";
import activityLogApi from "@/api/activity-log-api";
import harvestTypesApi from "@/api/harvest-types-api";

import harvestUtils from "@/utils/harvest-utils";
import { setAlertMessage } from "./alerts";

import {applicationId, feralAuthenticationAppUrl} from "@/utils/constants";
import plantingYearsApi from "@/api/planting-years-api";
import planningApi from "@/api/planning-api";
import activitySchedulesApi from "@/api/activity-schedules-api";

const localStorageKeys = {
    plantingYear: 'planting-year',
};

// A year is a number, as the service sends it. localStorage gives back a
// string, and anything else stored there is no year
function storedPlantingYear() {
    const year = Number(storageUtils.getLocalStorageEntry(localStorageKeys.plantingYear));
    return Number.isInteger(year) && year > 0 ? year : null;
}

export const useCommonStore = defineStore('common', {
    actions: {
        async fetchPlantingYears() {
            try {
                const result = await plantingYearsApi.fetchPlantingYears(storageUtils.tryToLoadTokenFromStorage());
                this.plantingYearsByYear = result.reduce((acc, py) => {
                    acc[py.plantingYear] = py;
                    return acc;
                }, {});
                this.availableYears = Object.keys(this.plantingYearsByYear).map(Number);
                this.selectedPlantingYear = this.plantingYearsByYear[this.plantingYear];
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching planting years');
            }
        },
        selectPlantingYear(year) {
            this.plantingYear = year;
            this.selectedPlantingYear = this.plantingYearsByYear[year];
            storageUtils.setLocalStorageEntry(localStorageKeys.plantingYear, year);
        },
        setAlertMessage,
    },
    state: () => {
        return {
            plantingYearsByYear: {},
            availableYears: [],
            plantingYear: storedPlantingYear() ?? new Date().getFullYear(),
            selectedPlantingYear: null,
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const useAuthenticationStore = defineStore('authentication', {
    actions: {
        redirectForSso() {
            // send to feral-auth with query param of application id "app=appId"
            window.location.href = `${feralAuthenticationAppUrl}/login?app=${applicationId}`;
        },
        async authenticate(ssoToken) {
            try {
                const actorToken = await authenticationApi.verifySsoToken(ssoToken);
                storageUtils.setTokenInLocalStorage(actorToken);
                this.isAuthenticated = true;
                this.showAppBar = true;
            } catch (err) {
                this.isAuthenticated = false;
                this.setAlertMessage(err, 'error', 'error authenticating sso token');
            }
        },
        async verifyToken() {
            this.isAuthenticated = await authenticationApi.verifyActorToken(storageUtils.tryToLoadTokenFromStorage());
            if (!this.isAuthenticated) {
                // a rejected token is no use: forget it, so it isn't asked
                // about again on every protected page
                this.clearToken();
                this.showAppBar = false;
            }
        },
        async logout() {
            try {
                await authenticationApi.logout(storageUtils.tryToLoadTokenFromStorage());
            } catch (err) {
                if (err.status === 401) {
                    // token must already be expired, don't worry about it
                } else {
                    this.setAlertMessage(err, 'error', 'error logging out');
                }
            }
            this.clearToken();
            this.showAppBar = false;
            this.isAuthenticated = false;
        },
        tokenPresent() {
            const maybeToken = storageUtils.tryToLoadTokenFromStorage();
            return maybeToken !== null;
        },
        clearToken() {
            storageUtils.clearTokenFromStorage();
        },
        setAlertMessage,
    },
    state: () => {
        return {
            isAuthenticated: false,
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
            showAppBar: storageUtils.tryToLoadTokenFromStorage() !== null,
        };
    },
});

export const usePlantingYearsStore = defineStore('plantingYears', {
    actions: {
        // Whether the years loaded
        async fetchPlantingYears() {
            try {
                this.plantingYears = await plantingYearsApi.fetchPlantingYears(storageUtils.tryToLoadTokenFromStorage());
                return true;
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching planting years');
                return false;
            }
        },
        async fetchPlantingYear(year) {
            try {
                this.plantingYear = await plantingYearsApi.fetchPlantingYear(storageUtils.tryToLoadTokenFromStorage(), year);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching planting year');
            }
        },
        async addPlantingYear(plantingYearRequest) {
            try {
                await plantingYearsApi.addPlantingYear(storageUtils.tryToLoadTokenFromStorage(), plantingYearRequest);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error adding planting year');
                throw err;
            }
        },
        setAlertMessage,
    },

    state: () => {
        return {
            plantingYears: [],
            plantingYear: null,
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const useActivitySchedulesStore = defineStore('activity-schedules', {
    actions: {
        async createSchedule(activitySchedule) {
            try {
                await activitySchedulesApi.createActivitySchedule(storageUtils.tryToLoadTokenFromStorage(), activitySchedule);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error adding activity schedule'));
                throw err;
            }
        },
        async fetchSchedules() {
            try {
                this.schedules = await activitySchedulesApi.listActivitySchedules(storageUtils.tryToLoadTokenFromStorage());
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching activity schedules');
            }
        },
        async getScheduleById(activityScheduleId) {
            try {
                this.selectedActivitySchedule = await activitySchedulesApi.getScheduleById(storageUtils.tryToLoadTokenFromStorage(), activityScheduleId);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching activity schedule by id: ' + activityScheduleId);
            }
        },
        async updateSchedule(activitySchedule) {
            try {
                this.selectedActivitySchedule = await activitySchedulesApi.updateActivitySchedule(storageUtils.tryToLoadTokenFromStorage(), activitySchedule);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error updating activity schedule'));
                throw err;
            }
        },
        async fetchActivityTypes() {
            try {
                this.activityTypes = await activitySchedulesApi.fetchActivityTypes();
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching activity types');
            }
        },
        async addScheduleItem(activityScheduleId, activityScheduleItem) {
            try {
                await activitySchedulesApi.addActivityScheduleItem(storageUtils.tryToLoadTokenFromStorage(), activityScheduleId, activityScheduleItem);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error adding activity schedule item'));
                throw err;
            }
        },
        async updateScheduleItem(activityScheduleItem) {
            try {
                await activitySchedulesApi.updateActivityScheduleItem(storageUtils.tryToLoadTokenFromStorage(), activityScheduleItem);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error updating activity schedule item'));
                throw err;
            }
        },
        async deleteScheduleItem(activityScheduleId, entryId) {
            try {
                await activitySchedulesApi.deleteActivityScheduleItem(storageUtils.tryToLoadTokenFromStorage(), activityScheduleId, entryId);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error deleting activity schedule item'));
                throw err;
            }
        },
        setAlertMessage,
    },
    state: () => {
        return {
            schedules: [],
            selectedActivitySchedule: null,
            activityTypes: [],
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const usePlantsStore = defineStore('plants', {
    actions: {
        async upsertPlant(plant) {
            try {
                this.loading = true;
                await plantsApi.upsertPlant(storageUtils.tryToLoadTokenFromStorage(), plant);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error upserting plant'));
                throw err;
            } finally {
                this.loading = false;
            }
        },
        async updatePlantScheduleAssignment(plantId, plantScheduleAssignment) {
            try {
                await plantsApi.updatePlantScheduleAssignment(storageUtils.tryToLoadTokenFromStorage(), plantId, plantScheduleAssignment);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error updating plant schedule assignments'));
                throw err;
            }
        },
        async fetchPlants() {
            try {
                this.plants = await plantsApi.fetchPlants(storageUtils.tryToLoadTokenFromStorage());
                this.plantsById = this.plants.reduce((acc, plant) => {
                    acc[plant.plantId] = plant;
                    return acc;
                }, {});
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching plants');
            }
        },
        async fetchPlantById(plantId) {
            try {
                this.loading = true;
                this.plantsById[plantId] = await plantsApi.fetchPlantById(storageUtils.tryToLoadTokenFromStorage(), plantId);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching plant');
            } finally {
                this.loading = false;
            }
        },
        async deletePlantById(plantId) {
            try {
                await plantsApi.deletePlantById(storageUtils.tryToLoadTokenFromStorage(), plantId);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error deleting plant'));
                throw err;
            }
        },
        async createCategory(category) {
            try {
                await plantsApi.createCategory(storageUtils.tryToLoadTokenFromStorage(), category);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error creating category'));
                throw err;
            }
        },
        async createSubcategory(subcategory) {
            try {
                await plantsApi.createSubcategory(storageUtils.tryToLoadTokenFromStorage(), subcategory);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error creating subcategory'));
                throw err;
            }
        },
        async fetchPlantCategories() {
            try {
                this.categories = await plantsApi.fetchPlantCategories(storageUtils.tryToLoadTokenFromStorage());
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching plant categories');
            }
        },
        async fetchHarvestTypes() {
            // fixed, server-seeded list, only changes with a service migration
            if (this.harvestTypes.length > 0) {
                return;
            }
            try {
                this.harvestTypes = await harvestTypesApi.fetchHarvestTypes(storageUtils.tryToLoadTokenFromStorage());
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching harvest types');
            }
        },
        setAlertMessage,
    },
    state: () => {
        return {
            loading: false,
            plants: [],
            plantsById: {},
            categories: [],
            harvestTypes: [],
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const usePlotsStore = defineStore('plots', {
    actions: {
        async upsertPlot(plot) {
            try {
                await plotsApi.upsertPlot(storageUtils.tryToLoadTokenFromStorage(), plot);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error upserting plot'));
                throw err;
            }
        },
        async fetchPlots() {
            try {
                this.plots = await plotsApi.fetchPlots(storageUtils.tryToLoadTokenFromStorage());
                this.plotsById = this.plots.reduce((acc, plot) => {
                    acc[plot.plotId] = plot;
                    return acc;
                }, {});
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching plots');
            }
        },
        setAlertMessage,
    },
    state: () => {
        return {
            plots: [],
            plotsById: {},
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const useMapsStore = defineStore('maps', {
    actions: {
        // Resolves to the new map, with its id. A failure alerts, with the
        // service's reason for a 400, and rejects, so the dialog stays open
        async createMap(map) {
            try {
                return await mapsApi.createMap(storageUtils.tryToLoadTokenFromStorage(), map);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error creating map'));
                throw err;
            }
        },
        // Saves the map and its whole layout, and keeps the reply as `map`. A
        // failure alerts, with the service's reason for a 400 or 409, and
        // rejects, so the editor keeps what was entered
        async updateMap(mapId, map) {
            try {
                this.map = await mapsApi.updateMap(storageUtils.tryToLoadTokenFromStorage(), mapId, map);
                return this.map;
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error saving map'));
                throw err;
            }
        },
        // Deletes the map, and forgets it if it's the one last fetched. A
        // failure alerts, and rejects, so the confirmation stays open
        async deleteMap(mapId) {
            try {
                await mapsApi.deleteMap(storageUtils.tryToLoadTokenFromStorage(), mapId);
                if (this.map?.mapId === mapId) {
                    this.map = null;
                }
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error deleting map'));
                throw err;
            }
        },
        // Which map each placed plot is on, by plot id, for every map but
        // `exceptMapId`: the service lists maps without their plots, so each
        // other map is read. Resolves to { plotId: mapName }; on a failure,
        // alerts and resolves to what it could read
        async placementsElsewhere(exceptMapId) {
            const token = storageUtils.tryToLoadTokenFromStorage();
            const placed = {};
            try {
                const others = (await mapsApi.listMaps(token)).filter(map => map.mapId !== exceptMapId);
                const read = await Promise.all(others.map(map => mapsApi.getMap(token, map.mapId)));
                for (const map of read) {
                    for (const plot of map.plots) {
                        placed[plot.plotId] = map.name;
                    }
                }
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error reading the other maps');
            }
            return placed;
        },
        async fetchMaps() {
            try {
                this.maps = await mapsApi.listMaps(storageUtils.tryToLoadTokenFromStorage());
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching maps');
            }
        },
        // The map, with its plots, as `map`: the one last fetched. A map that
        // fails to load leaves `map` as it was, so a page checks it's the
        // one it asked for
        async fetchMap(mapId) {
            try {
                this.loading = true;
                this.map = await mapsApi.getMap(storageUtils.tryToLoadTokenFromStorage(), mapId);
            } catch (err) {
                this.setAlertMessage(err, 'error', err?.status === 404 ? 'Map not found' : 'error fetching map');
            } finally {
                this.loading = false;
            }
        },
        setAlertMessage,
    },
    state: () => {
        return {
            maps: [],
            map: null,
            loading: false,
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const usePlantingsStore = defineStore('plantings', {
    actions: {
        async updatePlanting(plantingId, plantingUpdate) {
            try {
                this.plantingsById[plantingId] = await plantingsApi.updatePlanting(storageUtils.tryToLoadTokenFromStorage(), plantingId, plantingUpdate);
                this.setAlertMessage(null, 'success', 'planting updated successfully');
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error updating planting'));
                throw err;
            }
        },
        async createPlanting(plantingRequest) {
            try {
                const planting = await plantingsApi.createPlanting(storageUtils.tryToLoadTokenFromStorage(), plantingRequest);
                this.plantingsById[planting.plantingId] = planting;
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error creating planting'));
                throw err;
            }
        },
        async performPlantingAction(plantingId, action, actionData) {
            try {
                this.plantingsById[plantingId] = await plantingsApi.performPlantingAction(
                    storageUtils.tryToLoadTokenFromStorage(),
                    plantingId,
                    action,
                    actionData);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error performing planting action ' + action));
                throw err;
            }
        },
        async fetchPlantingsByYear(plantingYear) {
            try {
                this.plantings = await plantingsApi.fetchPlantingsByYear(storageUtils.tryToLoadTokenFromStorage(), plantingYear);
                this.plantingsById = this.plantings.reduce((acc, planting) => {
                    acc[planting.plantingId] = planting;
                    return acc;
                }, {});
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching plantings by year');
            }
        },
        // A year's plantings, returned rather than stored, for a page that
        // shows another year than the chosen one's: the store's list stays
        // the chosen year's. None, with the alert, when the fetch fails
        async plantingsOfYear(plantingYear) {
            try {
                return await plantingsApi.fetchPlantingsByYear(storageUtils.tryToLoadTokenFromStorage(), plantingYear);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching plantings by year');
                return [];
            }
        },
        async fetchPlantingById(plantingId) {
            try {
                this.plantingsById[plantingId] = await plantingsApi.fetchPlantingById(storageUtils.tryToLoadTokenFromStorage(), plantingId);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching planting by id: ' + plantingId);
            }
        },
        setAlertMessage,
    },
    state: () => {
        return {
            plantings: [],
            plantingsById: {},
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const useHarvestsStore = defineStore('harvests', {
    actions: {
        async upsertHarvests(harvests) {
            try {
                // each caller sends its year: the store has none of its own
                return await harvestsApi.upsertHarvests(storageUtils.tryToLoadTokenFromStorage(), harvests);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error inserting harvests'));
                throw err;
            }
        },
        // Rethrows, so the dialog can stay open with why
        async deleteHarvest(harvestId) {
            try {
                await harvestsApi.deleteHarvest(storageUtils.tryToLoadTokenFromStorage(), harvestId);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error deleting harvest');
                throw err;
            }
        },
        async fetchHarvestSummariesByYear(plantingYear) {
            try {
                this.harvestSummaries = await harvestsApi.fetchHarvestSummary(storageUtils.tryToLoadTokenFromStorage(), plantingYear);
                // the summary returns one row per planting x harvest type, so a planting can have
                // several quantities. never sum across types, they are not the same unit.
                this.harvestQuantitiesByPlanting = this.harvestSummaries.reduce((acc, harvestSummary) => {
                    if (!acc[harvestSummary.plantingId]) {
                        acc[harvestSummary.plantingId] = [];
                    }
                    acc[harvestSummary.plantingId].push({
                        harvestTypeId: harvestSummary.harvestTypeId,
                        harvestType: harvestSummary.harvestType,
                        quantity: harvestSummary.quantity,
                    });
                    return acc;
                }, {});
                Object.values(this.harvestQuantitiesByPlanting)
                    .forEach(quantities => quantities.sort(harvestUtils.sortByQuantityDescending));
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching harvest summaries by year');
            }
        },
        // filters narrow the year's harvests: { plantingId }
        async searchHarvests(year, filters = {}) {
            try {
                this.harvests = await harvestsApi
                    .searchHarvests(storageUtils.tryToLoadTokenFromStorage(), year, filters);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error searching harvests page');
            }
        },
        async fetchHarvestStats(year, statType) {
            try {
                // kept by the type asked for: the service's own statsType
                // always says Planting
                this.harvestStats[statType] = await harvestsApi
                    .fetchHarvestStats(storageUtils.tryToLoadTokenFromStorage(), year, statType);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching harvest stats');
            }
        },
        setAlertMessage,
    },
    state: () => {
        return {
            harvests: [],
            harvestSummaries: [],
            harvestQuantitiesByPlanting: {},
            // the year's stats by each type, each null until it loads
            harvestStats: { Plant: null, Planting: null },
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const useJournalStore = defineStore('journal', {
    actions: {
        async upsertJournalEntry(journalEntry) {
            try {
                await journalApi.upsertJournalEntry(storageUtils.tryToLoadTokenFromStorage(), journalEntry);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error upserting journal entry'));
                throw err;
            }
        },
        async fetchJournalEntriesByYear(plantingYear) {
            try {
                this.journalEntries = await journalApi.fetchJournalEntriesByYear(storageUtils.tryToLoadTokenFromStorage(), plantingYear);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching journal entries by year');
            }
        },
        setAlertMessage,
    },
    state: () => {
        return {
            journalEntries: [],
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const usePlanningStore = defineStore('planning', {
    actions: {
        async fetchPlanningDetailsByYear(plantingYear) {
            try {
                this.planningDetails = await planningApi.fetchPlanningDetailsByYear(storageUtils.tryToLoadTokenFromStorage(), plantingYear);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching planning details by year');
            }
        },
        setAlertMessage,
    },
    state: () => {
        return {
            planningDetails: null,
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

export const useActivityLogStore = defineStore('activity-log', {
    actions: {
        async upsertActivityLogEntry(activityLogEntry) {
            try {
                await activityLogApi.upsertActivityLogEntry(storageUtils.tryToLoadTokenFromStorage(), activityLogEntry);
            } catch (err) {
                this.setAlertMessage(err, 'error', harvestUtils.upsertErrorMessage(err, 'error upserting activity log entry'));
                throw err;
            }
        },
        async fetchActivityLogEntriesByYear(plantingYear) {
            try {
                this.activityLogEntries = await activityLogApi.fetchActivityLogEntriesByYear(storageUtils.tryToLoadTokenFromStorage(), plantingYear);
            } catch (err) {
                this.setAlertMessage(err, 'error', 'error fetching activity log entries by year');
            }
        },
        setAlertMessage,
    },
    state: () => {
        return {
            // TODO select activity type (source from backend)
            // TODO select sub type (source from backend)
            activityTypes: [
                {
                    name: 'FERTILIZE',
                    subTypes: [
                        'Miracle Grow',
                        'CalMag',
                        'Blood Meal',
                        'Bone Meal',
                        'Trifecta +',
                        'Crab and Lobster Shell Meal',
                        'True Organic Liquid All Purpose',
                        'Sulphur',
                        'Azomite',
                        'True Organic Tomato & Vegetable',
                        'Combo',
                    ]
                },
                {
                    name: 'TREAT',
                    subTypes: [
                        'Copper Fungicide',
                        'Insecticidal Soap',
                        'BT Thuricide',
                        'Neem Oil',
                        'Captain Jack Dead Bug',
                    ]
                },
            ],
            activityLogEntries: [],
            alertVisible: false,
            alertType: 'success',
            alertMessage: null,
        };
    },
});

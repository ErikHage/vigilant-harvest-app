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
import { loadFailure, notify, notifyFailure } from "./notifications";

import { currentToken, signOnClient } from "@/utils/sign-on";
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
            this.plantingYearsLoadError = null;
            try {
                const result = await plantingYearsApi.fetchPlantingYears(await currentToken());
                this.plantingYearsByYear = result.reduce((acc, py) => {
                    acc[py.plantingYear] = py;
                    return acc;
                }, {});
                this.availableYears = Object.keys(this.plantingYearsByYear).map(Number);
                this.selectedPlantingYear = this.plantingYearsByYear[this.plantingYear];
            } catch (err) {
                this.plantingYearsLoadError = loadFailure(err, 'error fetching planting years');
            }
        },
        selectPlantingYear(year) {
            this.plantingYear = year;
            this.selectedPlantingYear = this.plantingYearsByYear[year];
            storageUtils.setLocalStorageEntry(localStorageKeys.plantingYear, year);
        },
    },
    state: () => {
        return {
            plantingYearsByYear: {},
            availableYears: [],
            plantingYear: storedPlantingYear() ?? new Date().getFullYear(),
            selectedPlantingYear: null,
            plantingYearsLoadError: null,
        };
    },
});

export const useAuthenticationStore = defineStore('authentication', {
    actions: {
        // Signs on with PKCE: to feral-authentication's /authorize, which
        // signs the user in and sends the browser back to the callback page
        async startSignOn() {
            await signOnClient().startSignOn();
        },
        // Completes the sign-on from the query string that feral-authentication
        // sent the browser back with. The client keeps the tokens. Rejects with
        // the client's PkceSignOnError when it can't
        async completeSignOn(search) {
            try {
                await signOnClient().completeSignOn(search);
                // the newer sign-in replaces a single sign-on's
                storageUtils.clearTokenFromStorage();
                this.isAuthenticated = true;
                this.showAppBar = true;
            } catch (err) {
                this.isAuthenticated = false;
                throw err;
            }
        },
        async authenticate(ssoToken) {
            try {
                const actorToken = await authenticationApi.verifySsoToken(ssoToken);
                // the newer sign-in replaces a PKCE one, which may be another user's
                await signOnClient().signOut();
                storageUtils.setTokenInLocalStorage(actorToken);
                this.isAuthenticated = true;
                this.showAppBar = true;
            } catch (err) {
                this.isAuthenticated = false;
                notifyFailure(err, 'error authenticating sso token');
            }
        },
        async verifyToken() {
            let token;
            try {
                token = await currentToken();
            } catch (err) {
                // feral-authentication can't refresh the token now. The client
                // keeps the tokens, so a later visit can try again
                console.error(err);
                this.isAuthenticated = false;
                this.showAppBar = false;
                return;
            }

            this.isAuthenticated = token !== null && await authenticationApi.verifyActorToken(token);
            this.showAppBar = this.isAuthenticated;
            if (!this.isAuthenticated) {
                // a rejected token is no use: forget it, so it isn't asked
                // about again on every protected page
                await this.clearToken();
            }
        },
        // Resolves to a warning when the service couldn't end the session,
        // else null. The caller gives it once the signed-out frame shows: a
        // toast given now would go with FrAppShell
        async logout() {
            let warning = null;
            // A single sign-on's token ends its session at /logout. A PKCE
            // sign-in ends at the client's signOut, in clearToken
            const ssoToken = storageUtils.tryToLoadTokenFromStorage();
            if (ssoToken !== null) {
                try {
                    await authenticationApi.logout(ssoToken);
                } catch (err) {
                    if (err.status === 401) {
                        // token must already be expired, don't worry about it
                    } else {
                        console.error(err);
                        warning = 'error logging out';
                    }
                }
            }
            await this.clearToken();
            this.showAppBar = false;
            this.isAuthenticated = false;
            return warning;
        },
        // Whether there is a sign-in to verify. When feral-authentication
        // can't refresh its token now, there still is
        async tokenPresent() {
            try {
                return await currentToken() !== null;
            } catch {
                return true;
            }
        },
        // Forgets both kinds of token. signOut also asks feral-authentication
        // to end the PKCE sign-in, and never rejects
        async clearToken() {
            storageUtils.clearTokenFromStorage();
            await signOnClient().signOut();
        },
    },
    state: () => {
        return {
            isAuthenticated: false,
            // A PKCE sign-in shows it once the router guard verifies its token
            showAppBar: storageUtils.tryToLoadTokenFromStorage() !== null,
        };
    },
});

export const usePlantingYearsStore = defineStore('plantingYears', {
    actions: {
        // Whether the years loaded
        async fetchPlantingYears() {
            this.plantingYearsLoadError = null;
            try {
                this.plantingYears = await plantingYearsApi.fetchPlantingYears(await currentToken());
                return true;
            } catch (err) {
                this.plantingYearsLoadError = loadFailure(err, 'error fetching planting years');
                return false;
            }
        },
        async fetchPlantingYear(year) {
            this.plantingYearLoadError = null;
            try {
                this.plantingYear = await plantingYearsApi.fetchPlantingYear(await currentToken(), year);
            } catch (err) {
                this.plantingYearLoadError = loadFailure(err, 'error fetching planting year');
            }
        },
        async addPlantingYear(plantingYearRequest) {
            try {
                await plantingYearsApi.addPlantingYear(await currentToken(), plantingYearRequest);
            } catch (err) {
                notifyFailure(err, 'error adding planting year');
                throw err;
            }
        },
    },

    state: () => {
        return {
            plantingYears: [],
            plantingYear: null,
            plantingYearsLoadError: null,
            plantingYearLoadError: null,
        };
    },
});

export const useActivitySchedulesStore = defineStore('activity-schedules', {
    actions: {
        async createSchedule(activitySchedule) {
            try {
                await activitySchedulesApi.createActivitySchedule(await currentToken(), activitySchedule);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error adding activity schedule'));
                throw err;
            }
        },
        async fetchSchedules() {
            this.schedulesLoadError = null;
            try {
                this.schedules = await activitySchedulesApi.listActivitySchedules(await currentToken());
            } catch (err) {
                this.schedulesLoadError = loadFailure(err, 'error fetching activity schedules');
            }
        },
        async getScheduleById(activityScheduleId) {
            this.scheduleLoadError = null;
            try {
                this.selectedActivitySchedule = await activitySchedulesApi.getScheduleById(await currentToken(), activityScheduleId);
            } catch (err) {
                this.scheduleLoadError = loadFailure(err, 'error fetching activity schedule by id: ' + activityScheduleId);
            }
        },
        async updateSchedule(activitySchedule) {
            try {
                this.selectedActivitySchedule = await activitySchedulesApi.updateActivitySchedule(await currentToken(), activitySchedule);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error updating activity schedule'));
                throw err;
            }
        },
        async fetchActivityTypes() {
            this.activityTypesLoadError = null;
            try {
                this.activityTypes = await activitySchedulesApi.fetchActivityTypes();
            } catch (err) {
                this.activityTypesLoadError = loadFailure(err, 'error fetching activity types');
            }
        },
        async addScheduleItem(activityScheduleId, activityScheduleItem) {
            try {
                await activitySchedulesApi.addActivityScheduleItem(await currentToken(), activityScheduleId, activityScheduleItem);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error adding activity schedule item'));
                throw err;
            }
        },
        async updateScheduleItem(activityScheduleItem) {
            try {
                await activitySchedulesApi.updateActivityScheduleItem(await currentToken(), activityScheduleItem);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error updating activity schedule item'));
                throw err;
            }
        },
        async deleteScheduleItem(activityScheduleId, entryId) {
            try {
                await activitySchedulesApi.deleteActivityScheduleItem(await currentToken(), activityScheduleId, entryId);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error deleting activity schedule item'));
                throw err;
            }
        },
    },
    state: () => {
        return {
            schedules: [],
            selectedActivitySchedule: null,
            activityTypes: [],
            schedulesLoadError: null,
            scheduleLoadError: null,
            activityTypesLoadError: null,
        };
    },
});

export const usePlantsStore = defineStore('plants', {
    actions: {
        async upsertPlant(plant) {
            try {
                this.loading = true;
                await plantsApi.upsertPlant(await currentToken(), plant);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error upserting plant'));
                throw err;
            } finally {
                this.loading = false;
            }
        },
        async updatePlantScheduleAssignment(plantId, plantScheduleAssignment) {
            try {
                await plantsApi.updatePlantScheduleAssignment(await currentToken(), plantId, plantScheduleAssignment);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error updating plant schedule assignments'));
                throw err;
            }
        },
        async fetchPlants() {
            this.plantsLoadError = null;
            try {
                this.plants = await plantsApi.fetchPlants(await currentToken());
                this.plantsById = this.plants.reduce((acc, plant) => {
                    acc[plant.plantId] = plant;
                    return acc;
                }, {});
            } catch (err) {
                this.plantsLoadError = loadFailure(err, 'error fetching plants');
            }
        },
        async fetchPlantById(plantId) {
            this.plantLoadError = null;
            try {
                this.loading = true;
                this.plantsById[plantId] = await plantsApi.fetchPlantById(await currentToken(), plantId);
            } catch (err) {
                this.plantLoadError = loadFailure(err, 'error fetching plant');
            } finally {
                this.loading = false;
            }
        },
        async deletePlantById(plantId) {
            try {
                await plantsApi.deletePlantById(await currentToken(), plantId);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error deleting plant'));
                throw err;
            }
        },
        async createCategory(category) {
            try {
                await plantsApi.createCategory(await currentToken(), category);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error creating category'));
                throw err;
            }
        },
        async createSubcategory(subcategory) {
            try {
                await plantsApi.createSubcategory(await currentToken(), subcategory);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error creating subcategory'));
                throw err;
            }
        },
        async fetchPlantCategories() {
            this.categoriesLoadError = null;
            try {
                this.categories = await plantsApi.fetchPlantCategories(await currentToken());
            } catch (err) {
                this.categoriesLoadError = loadFailure(err, 'error fetching plant categories');
            }
        },
        async fetchHarvestTypes() {
            // fixed, server-seeded list, only changes with a service migration
            if (this.harvestTypes.length > 0) {
                return;
            }
            this.harvestTypesLoadError = null;
            try {
                this.harvestTypes = await harvestTypesApi.fetchHarvestTypes(await currentToken());
            } catch (err) {
                this.harvestTypesLoadError = loadFailure(err, 'error fetching harvest types');
            }
        },
    },
    state: () => {
        return {
            loading: false,
            plants: [],
            plantsById: {},
            categories: [],
            harvestTypes: [],
            plantsLoadError: null,
            plantLoadError: null,
            categoriesLoadError: null,
            harvestTypesLoadError: null,
        };
    },
});

export const usePlotsStore = defineStore('plots', {
    actions: {
        async upsertPlot(plot) {
            try {
                await plotsApi.upsertPlot(await currentToken(), plot);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error upserting plot'));
                throw err;
            }
        },
        async fetchPlots() {
            this.plotsLoadError = null;
            try {
                this.plots = await plotsApi.fetchPlots(await currentToken());
                this.plotsById = this.plots.reduce((acc, plot) => {
                    acc[plot.plotId] = plot;
                    return acc;
                }, {});
            } catch (err) {
                this.plotsLoadError = loadFailure(err, 'error fetching plots');
            }
        },
    },
    state: () => {
        return {
            plots: [],
            plotsById: {},
            plotsLoadError: null,
        };
    },
});

export const useMapsStore = defineStore('maps', {
    actions: {
        // Resolves to the new map, with its id. A failure says so in a toast,
        // with the service's reason for a 400, and rejects, so the dialog
        // stays open
        async createMap(map) {
            try {
                return await mapsApi.createMap(await currentToken(), map);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error creating map'));
                throw err;
            }
        },
        // Saves the map and its whole layout, and keeps the reply as `map`. A
        // failure says so in a toast, with the service's reason for a 400 or
        // 409, and rejects, so the editor keeps what was entered
        async updateMap(mapId, map) {
            try {
                this.map = await mapsApi.updateMap(await currentToken(), mapId, map);
                return this.map;
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error saving map'));
                throw err;
            }
        },
        // Deletes the map, and forgets it if it's the one last fetched. A
        // failure says so in a toast, and rejects, so the confirmation stays
        // open
        async deleteMap(mapId) {
            try {
                await mapsApi.deleteMap(await currentToken(), mapId);
                if (this.map?.mapId === mapId) {
                    this.map = null;
                }
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error deleting map'));
                throw err;
            }
        },
        // Which map each placed plot is on, in one read: resolves to every
        // placement, { plotId, mapId, mapName }. Not kept, so no page sees
        // another's. A failure sets the load error, and resolves to none
        async fetchPlacements() {
            this.placementsLoadError = null;
            try {
                return await mapsApi.listPlacements(await currentToken());
            } catch (err) {
                this.placementsLoadError = loadFailure(err, 'error fetching placements');
                return [];
            }
        },
        async fetchMaps() {
            this.mapsLoadError = null;
            try {
                this.maps = await mapsApi.listMaps(await currentToken());
            } catch (err) {
                this.mapsLoadError = loadFailure(err, 'error fetching maps');
            }
        },
        // The map, with its plots, as `map`: the one last fetched. A map that
        // fails to load leaves `map` as it was, so a page checks it's the
        // one it asked for
        async fetchMap(mapId) {
            this.mapLoadError = null;
            try {
                this.loading = true;
                this.map = await mapsApi.getMap(await currentToken(), mapId);
            } catch (err) {
                this.mapLoadError = loadFailure(err, err?.status === 404 ? 'Map not found' : 'error fetching map');
            } finally {
                this.loading = false;
            }
        },
    },
    state: () => {
        return {
            maps: [],
            map: null,
            loading: false,
            placementsLoadError: null,
            mapsLoadError: null,
            mapLoadError: null,
        };
    },
});

export const usePlantingsStore = defineStore('plantings', {
    actions: {
        async updatePlanting(plantingId, plantingUpdate) {
            try {
                this.plantingsById[plantingId] = await plantingsApi.updatePlanting(await currentToken(), plantingId, plantingUpdate);
                notify('success', 'planting updated successfully');
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error updating planting'));
                throw err;
            }
        },
        async createPlanting(plantingRequest) {
            try {
                const planting = await plantingsApi.createPlanting(await currentToken(), plantingRequest);
                this.plantingsById[planting.plantingId] = planting;
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error creating planting'));
                throw err;
            }
        },
        async performPlantingAction(plantingId, action, actionData) {
            try {
                this.plantingsById[plantingId] = await plantingsApi.performPlantingAction(
                    await currentToken(),
                    plantingId,
                    action,
                    actionData);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error performing planting action ' + action));
                throw err;
            }
        },
        async fetchPlantingsByYear(plantingYear) {
            this.plantingsLoadError = null;
            try {
                this.plantings = await plantingsApi.fetchPlantingsByYear(await currentToken(), plantingYear);
                this.plantingsById = this.plantings.reduce((acc, planting) => {
                    acc[planting.plantingId] = planting;
                    return acc;
                }, {});
            } catch (err) {
                this.plantingsLoadError = loadFailure(err, 'error fetching plantings by year');
            }
        },
        // A year's plantings, returned rather than stored, for a page that
        // shows another year than the chosen one's: the store's list stays
        // the chosen year's. None, with the load error, when the fetch fails
        async plantingsOfYear(plantingYear) {
            this.yearPlantingsLoadError = null;
            try {
                return await plantingsApi.fetchPlantingsByYear(await currentToken(), plantingYear);
            } catch (err) {
                this.yearPlantingsLoadError = loadFailure(err, 'error fetching plantings by year');
                return [];
            }
        },
        async fetchPlantingById(plantingId) {
            this.plantingLoadError = null;
            try {
                this.plantingsById[plantingId] = await plantingsApi.fetchPlantingById(await currentToken(), plantingId);
            } catch (err) {
                this.plantingLoadError = loadFailure(err, 'error fetching planting by id: ' + plantingId);
            }
        },
    },
    state: () => {
        return {
            plantings: [],
            plantingsById: {},
            plantingsLoadError: null,
            yearPlantingsLoadError: null,
            plantingLoadError: null,
        };
    },
});

export const useHarvestsStore = defineStore('harvests', {
    actions: {
        async upsertHarvests(harvests) {
            try {
                // each caller sends its year: the store has none of its own
                return await harvestsApi.upsertHarvests(await currentToken(), harvests);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error inserting harvests'));
                throw err;
            }
        },
        // Rethrows, so the dialog can stay open with why
        async deleteHarvest(harvestId) {
            try {
                await harvestsApi.deleteHarvest(await currentToken(), harvestId);
            } catch (err) {
                notifyFailure(err, 'error deleting harvest');
                throw err;
            }
        },
        async fetchHarvestSummariesByYear(plantingYear) {
            this.harvestSummariesLoadError = null;
            try {
                this.harvestSummaries = await harvestsApi.fetchHarvestSummary(await currentToken(), plantingYear);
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
                this.harvestSummariesLoadError = loadFailure(err, 'error fetching harvest summaries by year');
            }
        },
        // filters narrow the year's harvests: { plantingId }
        async searchHarvests(year, filters = {}) {
            this.harvestsLoadError = null;
            try {
                this.harvests = await harvestsApi
                    .searchHarvests(await currentToken(), year, filters);
            } catch (err) {
                this.harvestsLoadError = loadFailure(err, 'error searching harvests page');
            }
        },
        async fetchHarvestStats(year, statType) {
            this.harvestStatsLoadErrors[statType] = null;
            try {
                // kept by the type asked for: the service's own statsType
                // always says Planting
                this.harvestStats[statType] = await harvestsApi
                    .fetchHarvestStats(await currentToken(), year, statType);
            } catch (err) {
                this.harvestStatsLoadErrors[statType] = loadFailure(err, 'error fetching harvest stats');
            }
        },
    },
    state: () => {
        return {
            harvests: [],
            harvestSummaries: [],
            harvestQuantitiesByPlanting: {},
            // the year's stats by each type, each null until it loads
            harvestStats: { Plant: null, Planting: null },
            harvestSummariesLoadError: null,
            harvestsLoadError: null,
            // each null until that type's load fails
            harvestStatsLoadErrors: { Plant: null, Planting: null },
        };
    },
});

export const useJournalStore = defineStore('journal', {
    actions: {
        async upsertJournalEntry(journalEntry) {
            try {
                await journalApi.upsertJournalEntry(await currentToken(), journalEntry);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error upserting journal entry'));
                throw err;
            }
        },
        async fetchJournalEntriesByYear(plantingYear) {
            this.journalEntriesLoadError = null;
            try {
                this.journalEntries = await journalApi.fetchJournalEntriesByYear(await currentToken(), plantingYear);
            } catch (err) {
                this.journalEntriesLoadError = loadFailure(err, 'error fetching journal entries by year');
            }
        },
    },
    state: () => {
        return {
            journalEntries: [],
            journalEntriesLoadError: null,
        };
    },
});

export const usePlanningStore = defineStore('planning', {
    actions: {
        async fetchPlanningDetailsByYear(plantingYear) {
            this.planningDetailsLoadError = null;
            try {
                this.planningDetails = await planningApi.fetchPlanningDetailsByYear(await currentToken(), plantingYear);
            } catch (err) {
                this.planningDetailsLoadError = loadFailure(err, 'error fetching planning details by year');
            }
        },
    },
    state: () => {
        return {
            planningDetails: null,
            planningDetailsLoadError: null,
        };
    },
});

export const useActivityLogStore = defineStore('activity-log', {
    actions: {
        async upsertActivityLogEntry(activityLogEntry) {
            try {
                await activityLogApi.upsertActivityLogEntry(await currentToken(), activityLogEntry);
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error upserting activity log entry'));
                throw err;
            }
        },
        async fetchActivityLogEntriesByYear(plantingYear) {
            this.activityLogEntriesLoadError = null;
            try {
                this.activityLogEntries = await activityLogApi.fetchActivityLogEntriesByYear(await currentToken(), plantingYear);
            } catch (err) {
                this.activityLogEntriesLoadError = loadFailure(err, 'error fetching activity log entries by year');
            }
        },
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
            activityLogEntriesLoadError: null,
        };
    },
});

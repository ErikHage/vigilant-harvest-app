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
import { bulkActionDone } from "@/utils/bulk-actions";
import { loadFailure, notify, notifyFailure } from "./notifications";
import { loadForYear } from "./year-loads";

import { currentToken, signOnClient } from "@/utils/sign-on";
import plantingYearsApi from "@/api/planting-years-api";
import planningApi from "@/api/planning-api";
import activitySchedulesApi from "@/api/activity-schedules-api";
import activityTypesList from '@/api/static-data/activity-types';

const localStorageKeys = {
    plantingYear: 'planting-year',
};

// A year is a number, as the service sends it. localStorage gives back a
// string, and anything else stored there is no year
function storedPlantingYear() {
    const year = Number(storageUtils.getLocalStorageEntry(localStorageKeys.plantingYear));
    return Number.isInteger(year) && year > 0 ? year : null;
}

// The year to open on when `year` may not exist, as in January, before the new
// one is added: itself if it does, else the latest before it, else the
// earliest. With no years at all, itself
function nearestYear(year, years) {
    if (years.length === 0 || years.includes(year)) {
        return year;
    }
    const before = years.filter(each => each < year);
    return before.length > 0 ? Math.max(...before) : Math.min(...years);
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
                // not stored, as it wasn't chosen: a year added later is opened on
                this.plantingYear = nearestYear(this.plantingYear, this.availableYears);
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
                this.isAuthenticated = true;
                this.showAppBar = true;
            } catch (err) {
                this.isAuthenticated = false;
                throw err;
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
        // Never rejects: the client's signOut asks feral-authentication to end
        // the sign-in, and forgets the tokens whatever it answers
        async logout() {
            await this.clearToken();
            this.showAppBar = false;
            this.isAuthenticated = false;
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
        // Forgets the tokens. signOut also asks feral-authentication to end
        // the sign-in, and never rejects
        async clearToken() {
            await signOnClient().signOut();
        },
    },
    state: () => {
        return {
            isAuthenticated: false,
            // Shown once the router guard verifies the sign-in's token
            showAppBar: false,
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
        // Which map each placed plot is on in the planting year, in one read:
        // resolves to every placement, { plotId, mapId, mapName }. Not kept,
        // so no page sees another's. A failure sets the load error, and
        // resolves to none
        async fetchPlacements(plantingYear) {
            this.placementsLoadError = null;
            try {
                return await mapsApi.listPlacements(await currentToken(), plantingYear);
            } catch (err) {
                this.placementsLoadError = loadFailure(err, 'error fetching placements');
                return [];
            }
        },
        // The planting year's maps, as `maps`
        async fetchMaps(plantingYear) {
            await loadForYear(this.yearsAsked, 'maps', plantingYear, {
                clear: () => { this.maps = []; },
                fetch: token => mapsApi.listMaps(token, plantingYear),
                keep: answer => { this.maps = answer; },
                setError: message => { this.mapsLoadError = message; },
                failure: 'error fetching maps',
            });
        },
        // Another year's maps, for the add-year page to offer as copies:
        // resolves to them, and leaves `maps`, the chosen year's, alone. A
        // failure sets its own load error, and resolves to none
        async mapsOfYear(plantingYear) {
            this.yearMapsLoadError = null;
            try {
                return await mapsApi.listMaps(await currentToken(), plantingYear);
            } catch (err) {
                this.yearMapsLoadError = loadFailure(err, 'error fetching maps');
                return [];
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
            // what each list was last asked for, and so is of: see loadForYear
            yearsAsked: { maps: null },
            map: null,
            loading: false,
            placementsLoadError: null,
            mapsLoadError: null,
            yearMapsLoadError: null,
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
        // One action on several plantings, all or none. The service answers with
        // no plantings, so the page that asked loads what it shows again
        async performBulkPlantingAction(action, actionData, plantings) {
            try {
                await plantingsApi.performBulkPlantingAction(await currentToken(), action, actionData, plantings);
                notify('success', bulkActionDone(action, plantings.length));
            } catch (err) {
                notifyFailure(err, harvestUtils.upsertErrorMessage(err, 'error performing bulk action ' + action));
                throw err;
            }
        },
        async fetchPlantingsByYear(plantingYear) {
            await loadForYear(this.yearsAsked, 'plantings', plantingYear, {
                clear: () => {
                    this.plantings = [];
                    this.plantingsById = {};
                },
                fetch: token => plantingsApi.fetchPlantingsByYear(token, plantingYear),
                keep: answer => {
                    this.plantings = answer;
                    this.plantingsById = this.plantings.reduce((acc, planting) => {
                        acc[planting.plantingId] = planting;
                        return acc;
                    }, {});
                },
                setError: message => { this.plantingsLoadError = message; },
                failure: 'error fetching plantings by year',
            });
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
            // what each list was last asked for, and so is of: see loadForYear
            yearsAsked: { plantings: null },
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
            await loadForYear(this.yearsAsked, 'harvestSummaries', plantingYear, {
                clear: () => {
                    this.harvestSummaries = [];
                    this.harvestQuantitiesByPlanting = {};
                },
                fetch: token => harvestsApi.fetchHarvestSummary(token, plantingYear),
                keep: answer => {
                    this.harvestSummaries = answer;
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
                },
                setError: message => { this.harvestSummariesLoadError = message; },
                failure: 'error fetching harvest summaries by year',
            });
        },
        // filters narrow the year's harvests: { plantingId }. They are part of
        // what's asked for: one planting's harvests aren't the year's
        async searchHarvests(year, filters = {}) {
            await loadForYear(this.yearsAsked, 'harvests', `${year} ${JSON.stringify(filters)}`, {
                clear: () => { this.harvests = []; },
                fetch: token => harvestsApi.searchHarvests(token, year, filters),
                keep: answer => { this.harvests = answer; },
                setError: message => { this.harvestsLoadError = message; },
                failure: 'error searching harvests page',
            });
        },
        async fetchHarvestStats(year, statType) {
            await loadForYear(this.harvestStatsYears, statType, year, {
                clear: () => { this.harvestStats[statType] = null; },
                fetch: token => harvestsApi.fetchHarvestStats(token, year, statType),
                // kept by the type asked for: the service's own statsType
                // always says Planting
                keep: answer => { this.harvestStats[statType] = answer; },
                setError: message => { this.harvestStatsLoadErrors[statType] = message; },
                failure: 'error fetching harvest stats',
            });
        },
    },
    state: () => {
        return {
            harvests: [],
            // what each list was last asked for, and so is of: see loadForYear
            yearsAsked: { harvests: null, harvestSummaries: null },
            harvestSummaries: [],
            harvestQuantitiesByPlanting: {},
            // the year's stats by each type, each null until it loads
            harvestStats: { Plant: null, Planting: null },
            // the year each type's stats were last asked for, and so are of
            harvestStatsYears: { Plant: null, Planting: null },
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
            await loadForYear(this.yearsAsked, 'journalEntries', plantingYear, {
                clear: () => { this.journalEntries = []; },
                fetch: token => journalApi.fetchJournalEntriesByYear(token, plantingYear),
                keep: answer => { this.journalEntries = answer; },
                setError: message => { this.journalEntriesLoadError = message; },
                failure: 'error fetching journal entries by year',
            });
        },
    },
    state: () => {
        return {
            journalEntries: [],
            // what each list was last asked for, and so is of: see loadForYear
            yearsAsked: { journalEntries: null },
            journalEntriesLoadError: null,
        };
    },
});

export const usePlanningStore = defineStore('planning', {
    actions: {
        async fetchPlanningDetailsByYear(plantingYear) {
            await loadForYear(this.yearsAsked, 'planningDetails', plantingYear, {
                clear: () => { this.planningDetails = null; },
                fetch: token => planningApi.fetchPlanningDetailsByYear(token, plantingYear),
                keep: answer => { this.planningDetails = answer; },
                setError: message => { this.planningDetailsLoadError = message; },
                failure: 'error fetching planning details by year',
            });
        },
    },
    state: () => {
        return {
            planningDetails: null,
            // what each list was last asked for, and so is of: see loadForYear
            yearsAsked: { planningDetails: null },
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
            await loadForYear(this.yearsAsked, 'activityLogEntries', plantingYear, {
                clear: () => { this.activityLogEntries = []; },
                fetch: token => activityLogApi.fetchActivityLogEntriesByYear(token, plantingYear),
                keep: answer => { this.activityLogEntries = answer; },
                setError: message => { this.activityLogEntriesLoadError = message; },
                failure: 'error fetching activity log entries by year',
            });
        },
    },
    state: () => {
        return {
            activityTypes: activityTypesList.activityTypes,
            activityLogEntries: [],
            // what each list was last asked for, and so is of: see loadForYear
            yearsAsked: { activityLogEntries: null },
            activityLogEntriesLoadError: null,
        };
    },
});

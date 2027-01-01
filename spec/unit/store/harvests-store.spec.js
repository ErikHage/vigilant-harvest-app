import { createPinia, setActivePinia } from 'pinia';
import { useHarvestsStore } from '@/store';
import harvestsApi from '@/api/harvests-api';
import { apiError, httpError, serviceErrorBody } from '../../helpers/http-errors';
import { lastMessage, messages } from '../../helpers/notifications';
import { signedOnWith } from '../../helpers/sign-in';
import { describeYearLoad, heldAnswer } from '../../helpers/year-loads';

vi.mock('@/api/harvests-api');

const harvest = { plantingYear: 2026, plantingId: 'planting-1', quantity: 3, harvestDate: '2026-07-04', harvestTypeId: 2 };

describe('useHarvestsStore', () => {
    let store;
    let consoleError;

    beforeEach(() => {
        localStorage.clear();
        signedOnWith('a-token');
        setActivePinia(createPinia());
        store = useHarvestsStore();
        vi.useFakeTimers();
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.resetAllMocks();
        vi.restoreAllMocks();
    });

    it('starts with no harvests, summaries or stats', () => {
        expect(store.harvests).toEqual([]);
        expect(store.harvestSummaries).toEqual([]);
        expect(store.harvestQuantitiesByPlanting).toEqual({});
        expect(store.harvestStats).toEqual({ Plant: null, Planting: null });
    });

    describe('deleteHarvest', () => {
        it('deletes the harvest', async () => {
            harvestsApi.deleteHarvest.mockResolvedValue('OK');

            await store.deleteHarvest('harvest-1');

            expect(harvestsApi.deleteHarvest).toHaveBeenCalledWith('a-token', 'harvest-1');
            expect(messages()).toEqual([]);
        });

        it('says so in a toast, and rejects, when the delete fails', async () => {
            const err = apiError(500, '<html>Internal Server Error</html>');
            harvestsApi.deleteHarvest.mockRejectedValue(err);

            await expect(store.deleteHarvest('harvest-1')).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'error deleting harvest' });
            expect(consoleError).toHaveBeenCalledWith(err);
        });
    });

    describe('upsertHarvests', () => {
        it('saves the harvests and returns what the service returns', async () => {
            harvestsApi.upsertHarvests.mockResolvedValue([{ ...harvest, harvestId: 'harvest-1' }]);

            const saved = await store.upsertHarvests([harvest]);

            expect(harvestsApi.upsertHarvests).toHaveBeenCalledWith('a-token', [harvest]);
            expect(saved).toEqual([{ ...harvest, harvestId: 'harvest-1' }]);
            expect(messages()).toEqual([]);
        });

        // Both callers send their own plantingYear; the store adds no
        // default, since it has no year of its own (backlog B10)
        it('sends each harvest as given', async () => {
            const { plantingYear: _, ...withoutYear } = harvest;
            harvestsApi.upsertHarvests.mockResolvedValue([]);

            await store.upsertHarvests([withoutYear]);

            // toStrictEqual, because toEqual would also pass with an undefined plantingYear key
            const [, sent] = harvestsApi.upsertHarvests.mock.calls[0];
            expect(sent).toStrictEqual([withoutYear]);
        });

        it("shows the service's message for a 400, and rejects", async () => {
            const err = apiError(400, serviceErrorBody(400, 'harvests[0].quantity must be greater than 0'));
            harvestsApi.upsertHarvests.mockRejectedValue(err);

            await expect(store.upsertHarvests([harvest])).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'harvests[0].quantity must be greater than 0' });
            expect(consoleError).toHaveBeenCalledWith(err);
        });

        it('shows the generic message for any other failure, and rejects', async () => {
            const err = apiError(500, '<html>Internal Server Error</html>');
            harvestsApi.upsertHarvests.mockRejectedValue(err);

            await expect(store.upsertHarvests([harvest])).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'error inserting harvests' });
        });
    });

    describe('fetchHarvestSummariesByYear', () => {
        // Three types for planting-1, in an order that neither sorting nor
        // reversing leaves as it is
        const summaries = [
            { plantingId: 'planting-1', harvestTypeId: 2, harvestType: 'pounds', quantity: 4 },
            { plantingId: 'planting-2', harvestTypeId: 1, harvestType: 'unspecified', quantity: 7 },
            { plantingId: 'planting-1', harvestTypeId: 1, harvestType: 'unspecified', quantity: 12 },
            { plantingId: 'planting-1', harvestTypeId: 3, harvestType: 'ounces', quantity: 9 },
        ];

        it("loads the year's summaries", async () => {
            harvestsApi.fetchHarvestSummary.mockResolvedValue(summaries);

            await store.fetchHarvestSummariesByYear(2026);

            expect(harvestsApi.fetchHarvestSummary).toHaveBeenCalledWith('a-token', 2026);
            expect(store.harvestSummaries).toEqual(summaries);
        });

        it('groups the quantities by planting, one per harvest type, largest first, never summed', async () => {
            harvestsApi.fetchHarvestSummary.mockResolvedValue(summaries);

            await store.fetchHarvestSummariesByYear(2026);

            expect(store.harvestQuantitiesByPlanting).toEqual({
                'planting-1': [
                    { harvestTypeId: 1, harvestType: 'unspecified', quantity: 12 },
                    { harvestTypeId: 3, harvestType: 'ounces', quantity: 9 },
                    { harvestTypeId: 2, harvestType: 'pounds', quantity: 4 },
                ],
                'planting-2': [
                    { harvestTypeId: 1, harvestType: 'unspecified', quantity: 7 },
                ],
            });
        });

        it('sets the load error and logs, keeping what it had, when the fetch fails', async () => {
            harvestsApi.fetchHarvestSummary.mockResolvedValueOnce(summaries);
            await store.fetchHarvestSummariesByYear(2026);
            const err = httpError(500);
            harvestsApi.fetchHarvestSummary.mockRejectedValueOnce(err);

            await store.fetchHarvestSummariesByYear(2026);

            expect(store.harvestSummariesLoadError).toBe('error fetching harvest summaries by year');
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store.harvestSummaries).toEqual(summaries);
        });

        const [first, second] = summaries;
        const quantities = ({ harvestTypeId, harvestType, quantity }) => [{ harvestTypeId, harvestType, quantity }];

        describeYearLoad({
            useStore: useHarvestsStore,
            load: (store, year) => store.fetchHarvestSummariesByYear(year),
            fetch: harvestsApi.fetchHarvestSummary,
            shown: store => ({ rows: store.harvestSummaries, byPlanting: store.harvestQuantitiesByPlanting }),
            none: { rows: [], byPlanting: {} },
            years: [
                { answer: [first], shows: { rows: [first], byPlanting: { 'planting-1': quantities(first) } } },
                { answer: [second], shows: { rows: [second], byPlanting: { 'planting-2': quantities(second) } } },
            ],
            loadError: 'harvestSummariesLoadError',
            message: 'error fetching harvest summaries by year',
        });
    });

    describe.each([
        {
            action: 'searchHarvests',
            args: [2026],
            api: 'searchHarvests',
            apiArgs: ['a-token', 2026, {}],
            result: [harvest],
            field: 'harvests',
            failure: 'error searching harvests page',
        },
        {
            action: 'searchHarvests',
            args: [2026, { plantingId: 'p-1' }],
            api: 'searchHarvests',
            apiArgs: ['a-token', 2026, { plantingId: 'p-1' }],
            result: [harvest],
            field: 'harvests',
            failure: 'error searching harvests page',
        },
    ])('$action with $args', ({ action, args, api, apiArgs, result, field, failure }) => {
        it(`stores what the service returns in ${field}`, async () => {
            harvestsApi[api].mockResolvedValue(result);

            await store[action](...args);

            expect(harvestsApi[api]).toHaveBeenCalledWith(...apiArgs);
            expect(store[field]).toEqual(result);
        });

        it('sets the load error and logs, keeping what it had, when it fails', async () => {
            const err = httpError(500);
            harvestsApi[api].mockRejectedValue(err);
            const before = store[field];

            await store[action](...args);

            expect(store.harvestsLoadError).toBe(failure);
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store[field]).toEqual(before);
        });
    });

    describe('searchHarvests', () => {
        const later = { ...harvest, plantingId: 'planting-2', quantity: 5 };

        describeYearLoad({
            useStore: useHarvestsStore,
            load: (store, year) => store.searchHarvests(year),
            fetch: harvestsApi.searchHarvests,
            shown: store => store.harvests,
            none: [],
            years: [{ answer: [harvest], shows: [harvest] }, { answer: [later], shows: [later] }],
            loadError: 'harvestsLoadError',
            message: 'error searching harvests page',
        });

        // A planting's page searches for its own harvests, into the field the
        // harvests page fills with the whole year's
        it("ignores one planting's harvests when they come after the whole year's were asked for", async () => {
            const late = heldAnswer(harvestsApi.searchHarvests);
            const loadingLate = store.searchHarvests(2026, { plantingId: 'planting-1' });
            harvestsApi.searchHarvests.mockResolvedValueOnce([harvest, later]);
            await store.searchHarvests(2026);

            late.resolve([harvest]);
            await loadingLate;

            expect(store.harvests).toEqual([harvest, later]);
        });
    });

    // The stats are kept by the type asked for: the service's own statsType
    // always says Planting (B29)
    describe('fetchHarvestStats', () => {
        const plantStats = { statsType: 'Planting', stats: [{ plantId: 'plant-1' }] };
        const plantingStats = { statsType: 'Planting', stats: [{ plantingId: 'planting-1' }] };

        it("stores each type's stats under that type, leaving the other's", async () => {
            harvestsApi.fetchHarvestStats.mockResolvedValueOnce(plantStats).mockResolvedValueOnce(plantingStats);

            await store.fetchHarvestStats(2026, 'Plant');
            await store.fetchHarvestStats(2026, 'Planting');

            expect(harvestsApi.fetchHarvestStats).toHaveBeenCalledWith('a-token', 2026, 'Plant');
            expect(harvestsApi.fetchHarvestStats).toHaveBeenCalledWith('a-token', 2026, 'Planting');
            expect(store.harvestStats).toEqual({ Plant: plantStats, Planting: plantingStats });
        });

        it('sets the load error and logs, keeping what it had for that type, when it fails', async () => {
            harvestsApi.fetchHarvestStats.mockResolvedValueOnce(plantStats);
            await store.fetchHarvestStats(2026, 'Plant');
            const err = httpError(500);
            harvestsApi.fetchHarvestStats.mockRejectedValue(err);

            await store.fetchHarvestStats(2026, 'Plant');
            await store.fetchHarvestStats(2026, 'Planting');

            expect(store.harvestStatsLoadErrors).toEqual({ Plant: 'error fetching harvest stats', Planting: 'error fetching harvest stats' });
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store.harvestStats).toEqual({ Plant: plantStats, Planting: null });
        });

        // One year's stats showed under another until its own came, and stayed
        // if they never did (#26)
        describe('for another year', () => {
            const nextStats = { statsType: 'Planting', stats: [{ plantId: 'plant-2' }] };

            it("drops that type's stats as the load starts, leaving the other's", async () => {
                harvestsApi.fetchHarvestStats.mockResolvedValueOnce(plantStats).mockResolvedValueOnce(plantingStats);
                await store.fetchHarvestStats(2026, 'Plant');
                await store.fetchHarvestStats(2026, 'Planting');
                const answer = heldAnswer(harvestsApi.fetchHarvestStats);

                const loading = store.fetchHarvestStats(2025, 'Plant');
                expect(store.harvestStats).toEqual({ Plant: null, Planting: plantingStats });

                answer.resolve(nextStats);
                await loading;
                expect(store.harvestStats).toEqual({ Plant: nextStats, Planting: plantingStats });
            });

            it('keeps the stats while the same year loads again', async () => {
                harvestsApi.fetchHarvestStats.mockResolvedValueOnce(plantStats);
                await store.fetchHarvestStats(2026, 'Plant');
                const answer = heldAnswer(harvestsApi.fetchHarvestStats);

                const loading = store.fetchHarvestStats(2026, 'Plant');
                expect(store.harvestStats.Plant).toEqual(plantStats);

                answer.resolve(nextStats);
                await loading;
                expect(store.harvestStats.Plant).toEqual(nextStats);
            });

            it('has none, and the load error, when the load fails', async () => {
                harvestsApi.fetchHarvestStats.mockResolvedValueOnce(plantStats).mockRejectedValueOnce(httpError(500));
                await store.fetchHarvestStats(2026, 'Plant');

                await store.fetchHarvestStats(2025, 'Plant');

                expect(store.harvestStats.Plant).toBeNull();
                expect(store.harvestStatsLoadErrors.Plant).toBe('error fetching harvest stats');
            });

            it("ignores the earlier year's stats when they come late", async () => {
                const late = heldAnswer(harvestsApi.fetchHarvestStats);
                const loadingLate = store.fetchHarvestStats(2026, 'Plant');
                harvestsApi.fetchHarvestStats.mockResolvedValueOnce(nextStats);
                await store.fetchHarvestStats(2025, 'Plant');

                late.resolve(plantStats);
                await loadingLate;

                expect(store.harvestStats.Plant).toEqual(nextStats);
            });

            it("logs the earlier year's failure when it comes late, and shows no load error", async () => {
                const late = heldAnswer(harvestsApi.fetchHarvestStats);
                const loadingLate = store.fetchHarvestStats(2026, 'Plant');
                harvestsApi.fetchHarvestStats.mockResolvedValueOnce(nextStats);
                await store.fetchHarvestStats(2025, 'Plant');
                const err = httpError(500);

                late.reject(err);
                await loadingLate;

                expect(store.harvestStats.Plant).toEqual(nextStats);
                expect(store.harvestStatsLoadErrors.Plant).toBeNull();
                expect(consoleError).toHaveBeenCalledWith(err);
            });
        });
    });
});

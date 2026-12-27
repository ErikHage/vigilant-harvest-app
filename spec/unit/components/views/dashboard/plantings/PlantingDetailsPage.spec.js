import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import PlantingDetailsPage from '@/components/views/dashboard/plantings/PlantingDetailsPage.vue';
import PlantingDetailsTab from '@/components/plantings/PlantingDetailsTab.vue';
import PlantingHistoryTab from '@/components/plantings/PlantingHistoryTab.vue';
import PlantingHarvestsTab from '@/components/plantings/PlantingHarvestsTab.vue';
import CommentPlantingActionDialog from '@/components/plantings/CommentPlantingActionDialog.vue';
import StartPlantingActionDialog from '@/components/plantings/StartPlantingActionDialog.vue';
import SplitPlantingActionDialog from '@/components/plantings/SplitPlantingActionDialog.vue';
import PlantPlantingActionDialog from '@/components/plantings/PlantPlantingActionDialog.vue';
import DeletePlantingActionDialog from '@/components/plantings/DeletePlantingActionDialog.vue';
import RetirePlantingActionDialog from '@/components/plantings/RetirePlantingActionDialog.vue';
import { useHarvestsStore, usePlantingsStore, usePlantsStore, usePlotsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { buttonLabelled } from '../../../../../helpers/fields';
import { aPlanting } from '../../../../../helpers/plantings';
import { aHarvest } from '../../../../../helpers/harvests';
import { httpError } from '../../../../../helpers/http-errors';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

const plants = [{ plantId: 'plant-1', friendlyName: 'Provider bush bean' }];
const plots = [{ plotId: 'plot-1', friendlyName: 'North bed' }];

// Any warning fails the test

async function mountPage({ planting = aPlanting(), state = {}, beforeMount = () => {} } = {}) {
    const pinia = createTestingPinia({
        initialState: {
            plantings: { plantingsById: planting ? { 'planting-1': planting } : {}, ...state.plantings },
            plants: { plants, plantsById: { 'plant-1': plants[0] }, ...state.plants },
            plots: { plots, plotsById: { 'plot-1': plots[0] }, ...state.plots },
            harvests: { harvests: [], ...state.harvests },
        },
    });
    const store = usePlantingsStore(pinia);
    const harvestsStore = useHarvestsStore(pinia);
    beforeMount(store, harvestsStore);
    const $router = { push: vi.fn() };
    const wrapper = mountWithPlugins(PlantingDetailsPage, {
        global: {
            plugins: [pinia],
            mocks: { $route: { params: { plantingId: 'planting-1' } }, $router },
            // Each dialog has its own spec; here only which ones show matters
            stubs: {
                CommentPlantingActionDialog: true,
                StartPlantingActionDialog: true,
                SplitPlantingActionDialog: true,
                PlantPlantingActionDialog: true,
                DeletePlantingActionDialog: true,
                RetirePlantingActionDialog: true,
            },
        },
    });
    await flushPromises();
    return { wrapper, store, harvestsStore, $router, pinia };
}

const actionDialogs = [
    ['Comment', CommentPlantingActionDialog],
    ['Start', StartPlantingActionDialog],
    ['Split', SplitPlantingActionDialog],
    ['Plant', PlantPlantingActionDialog],
    ['Delete', DeletePlantingActionDialog],
    ['Retire', RetirePlantingActionDialog],
];
const shownActions = wrapper => actionDialogs.filter(([, dialog]) => wrapper.findComponent(dialog).exists()).map(([name]) => name);

describe('PlantingDetailsPage', () => {
    let warn;

    beforeEach(() => {
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        expect(warn.mock.calls).toEqual([]);
        vi.restoreAllMocks();
    });

    describe('loading', () => {
        // It loaded no plants, so opened from the plan it showed the plant's id
        // (backlog A32). The planting comes last, to be shown with their names
        it('loads the plots and the plants, then the planting', async () => {
            const { store, pinia } = await mountPage();
            const order = action => vi.mocked(action).mock.invocationCallOrder[0];

            expect(store.fetchPlantingById).toHaveBeenCalledWith('planting-1');
            expect(order(usePlotsStore(pinia).fetchPlots)).toBeLessThan(order(store.fetchPlantingById));
            expect(order(usePlantsStore(pinia).fetchPlants)).toBeLessThan(order(store.fetchPlantingById));
        });

        it('shows the planting: its name, id and status', async () => {
            const { wrapper } = await mountPage();

            expect(wrapper.find('h1').text()).toBe('Early beans');
            expect(wrapper.text()).toContain('planting-1');
            expect(wrapper.find('.fr-chip').text()).toBe('PLANTED');
        });

        it('gives the details tab its copy of the planting, with the plants and plots', async () => {
            const { wrapper } = await mountPage();

            const tab = wrapper.findComponent(PlantingDetailsTab);
            expect(tab.props('planting')).toMatchObject({ plantingId: 'planting-1', name: 'Early beans', currentStatus: 'PLANTED' });
            expect(tab.props('planting')).not.toBe(aPlanting());
            expect(tab.props('plants')).toEqual(plants);
            expect(tab.props('plots')).toEqual(plots);
            expect(tab.props('enableEdit')).toBe(false);
        });

        it('copies a planting with little set, leaving the rest undefined', async () => {
            const bare = { plantingId: 'planting-1', name: 'Bare', currentStatus: 'CREATED' };
            const { wrapper } = await mountPage({ planting: bare });

            const copy = wrapper.findComponent(PlantingDetailsTab).props('planting');
            expect(copy).toMatchObject({ plantingId: 'planting-1', name: 'Bare', statusHistory: [] });
            expect(copy.plotId).toBeUndefined();
            expect(copy.sowDate).toBeUndefined();
        });

        it('shows the history, oldest first, on the History tab', async () => {
            const { wrapper } = await mountPage();

            await wrapper.findAll('[role="tab"]').find(tab => tab.text() === 'History').trigger('click');
            await flushPromises();

            expect(wrapper.findComponent(PlantingHistoryTab).props('history').map(item => item.plantingHistoryId))
                .toEqual(['h-1', 'h-2', 'h-3', 'h-4']);
        });

        // It sorts a copy of the store's own array (backlog B21). The store
        // holds the very array given, so its order is checked against a fresh
        // planting's
        it("leaves the store's history array as it was", async () => {
            const { wrapper, pinia } = await mountPage({ planting: aPlanting() });

            await wrapper.findAll('[role="tab"]').find(tab => tab.text() === 'History').trigger('click');
            await flushPromises();

            expect(pinia.state.value.plantings.plantingsById['planting-1'].statusHistory.map(item => item.plantingHistoryId))
                .toEqual(aPlanting().statusHistory.map(item => item.plantingHistoryId));
        });

        it.each([
            ['plantings', 'plantingLoadError', 'error fetching planting by id: planting-1'],
            ['plots', 'plotsLoadError', 'error fetching plots'],
            ['plants', 'plantsLoadError', 'error fetching plants'],
            ['harvests', 'harvestsLoadError', 'error searching harvests page'],
        ])("shows the %s store's %s", async (store, field, message) => {
            const { wrapper } = await mountPage({ state: { [store]: { [field]: message } } });

            expect(loadErrorsShown(wrapper)).toEqual([message]);
        });

        // The load error says why; the page shows its title and the load error
        // (backlog A25). The mount's own refresh isn't awaited, so a throw
        // there would fail the run as an unhandled rejection
        it("doesn't throw when the planting isn't loaded", async () => {
            const { wrapper } = await mountPage({ planting: null });

            await expect(wrapper.vm.refreshData()).resolves.toBeUndefined();
            expect(wrapper.find('h1').text()).toBe('Planting Details');
        });

        // Comment was rendered without a planting too (backlog B26)
        it('offers no action until the planting loads', async () => {
            const { wrapper } = await mountPage({
                planting: null,
                beforeMount: store => store.fetchPlantingById.mockReturnValueOnce(new Promise(() => {})),
            });

            expect(shownActions(wrapper)).toEqual([]);
        });
    });

    describe('harvests', () => {
        const openHarvests = async wrapper => {
            await wrapper.findAll('[role="tab"]').find(tab => tab.text() === 'Harvests').trigger('click');
            await flushPromises();
            return wrapper.findComponent(PlantingHarvestsTab);
        };

        it("searches the planting's current year for its harvests", async () => {
            const { harvestsStore } = await mountPage();

            expect(harvestsStore.searchHarvests).toHaveBeenCalledWith(2026, { plantingId: 'planting-1' });
        });

        it("shows what the search found, offering the planting's years, newest first", async () => {
            const found = [aHarvest()];
            const { wrapper } = await mountPage({
                beforeMount: (_, harvestsStore) => harvestsStore.searchHarvests.mockImplementation(async () => {
                    harvestsStore.harvests = found;
                }),
            });

            const tab = await openHarvests(wrapper);

            expect(tab.props()).toMatchObject({ harvests: found, years: [2026, 2025], year: 2026, loaded: true });
        });

        // the service can send plantingYears empty
        it('offers the current year when the planting lists no years', async () => {
            const { wrapper } = await mountPage({ planting: aPlanting({ plantingYears: [] }) });

            expect((await openHarvests(wrapper)).props('years')).toEqual([2026]);
        });

        it('searches again when another year is chosen', async () => {
            const { wrapper, harvestsStore } = await mountPage();
            const tab = await openHarvests(wrapper);

            await tab.vm.$emit('update:year', 2025);
            await flushPromises();

            expect(harvestsStore.searchHarvests).toHaveBeenLastCalledWith(2025, { plantingId: 'planting-1' });
            expect(tab.props('year')).toBe(2025);
        });

        it('keeps the year chosen when the page reloads after an action', async () => {
            const { wrapper, harvestsStore } = await mountPage();
            await (await openHarvests(wrapper)).vm.$emit('update:year', 2025);
            await flushPromises();

            await wrapper.findComponent(CommentPlantingActionDialog).props('onSubmit')('COMMENT', { comment: 'note' });
            await flushPromises();

            expect(harvestsStore.searchHarvests).toHaveBeenLastCalledWith(2025, { plantingId: 'planting-1' });
        });

        // The field is shared with the Review Harvests page: a failed search
        // shows none of what it held, and the store's load error says why
        it('shows no harvests left in the store when the search fails', async () => {
            const { wrapper } = await mountPage({ state: { harvests: { harvests: [aHarvest({ plantingId: 'another' })] } } });

            expect((await openHarvests(wrapper)).props('harvests')).toEqual([]);
        });

        it('shows nothing while the search is on its way', async () => {
            const { wrapper } = await mountPage({
                state: { harvests: { harvests: [aHarvest()] } },
                beforeMount: (_, harvestsStore) => harvestsStore.searchHarvests.mockReturnValue(new Promise(() => {})),
            });

            expect((await openHarvests(wrapper)).props()).toMatchObject({ harvests: [], loaded: false });
        });
    });

    describe('actions', () => {
        it.each([
            ['CREATED', 24, ['Comment', 'Start', 'Plant', 'Delete']],
            ['STARTED', 24, ['Comment', 'Split', 'Plant', 'Retire']],
            ['STARTED', 1, ['Comment', 'Plant', 'Retire']],
            ['PLANTED', 20, ['Comment', 'Retire']],
            ['RETIRED', 20, ['Comment']],
        ])('offers %s plantings, with %i sown, these actions: %j', async (currentStatus, numberSown, actions) => {
            const { wrapper } = await mountPage({ planting: aPlanting({ currentStatus, numberSown }) });

            expect(shownActions(wrapper)).toEqual(actions);
        });

        it.each([
            ['COMMENT', { comment: 'note' }],
            ['START', { numberSown: 24 }],
            ['PLANT', { plotId: 'plot-1' }],
            ['RETIRE', { comment: 'done' }],
        ])('performs %s, then reloads', async (action, data) => {
            const { wrapper, store, $router } = await mountPage({ planting: aPlanting({ currentStatus: 'CREATED' }) });

            await wrapper.findComponent(CommentPlantingActionDialog).props('onSubmit')(action, data);
            await flushPromises();

            expect(store.performPlantingAction).toHaveBeenCalledWith('planting-1', action, data);
            expect(store.fetchPlantingById).toHaveBeenCalledTimes(2);
            expect($router.push).not.toHaveBeenCalled();
        });

        it.each(['DELETE', 'SPLIT'])('performs %s, then goes to the plantings', async action => {
            const { wrapper, store, $router } = await mountPage({ planting: aPlanting({ currentStatus: 'CREATED' }) });

            await wrapper.findComponent(CommentPlantingActionDialog).props('onSubmit')(action, {});
            await flushPromises();

            expect(store.performPlantingAction).toHaveBeenCalledWith('planting-1', action, {});
            expect($router.push).toHaveBeenCalledWith({ name: 'PlantingsPage' });
            expect(store.fetchPlantingById).toHaveBeenCalledTimes(1);
        });

        // So the action's dialog, which waits for it, stays open and says why
        it.each(['START', 'DELETE', 'SPLIT'])('rejects when %s fails, staying put without reloading', async action => {
            const { wrapper, store, $router } = await mountPage({ planting: aPlanting({ currentStatus: 'CREATED' }) });
            const err = httpError(400);
            store.performPlantingAction.mockRejectedValue(err);

            await expect(wrapper.findComponent(CommentPlantingActionDialog).props('onSubmit')(action, {})).rejects.toBe(err);
            await flushPromises();

            expect($router.push).not.toHaveBeenCalled();
            expect(store.fetchPlantingById).toHaveBeenCalledTimes(1);
        });
    });

    describe('editing', () => {
        // The tab edits the page's copy in place, as its fields do
        async function edit(wrapper, field, value) {
            wrapper.findComponent(PlantingDetailsTab).props('planting')[field] = value;
            await flushPromises();
        }

        const updateEnabled = wrapper => buttonLabelled(wrapper, 'Update').attributes('disabled') === undefined;

        it('unlocks the details tab with the lock switch, and Update once something is edited', async () => {
            const { wrapper } = await mountPage();
            expect(updateEnabled(wrapper)).toBe(false);
            expect(wrapper.find('.mdi-lock').exists()).toBe(true);

            await wrapper.find('.fr-toggle-switch input').setValue(true);

            expect(wrapper.findComponent(PlantingDetailsTab).props('enableEdit')).toBe(true);
            expect(wrapper.find('.mdi-lock-open').exists()).toBe(true);
            expect(updateEnabled(wrapper)).toBe(false);

            await edit(wrapper, 'name', 'Earliest beans');

            expect(updateEnabled(wrapper)).toBe(true);
        });

        it.each([
            ['CREATED', { name: 'Earliest beans', seedSource: "Johnny's", lotNumber: 'L-14', plantId: 'plant-1', targetPlantingDate: '2026-05-17', leadTimeWeeks: 3 }],
            ['STARTED', { name: 'Earliest beans', seedSource: "Johnny's", lotNumber: 'L-14', sowDate: '2026-04-20', numberSown: 24, targetPlantingDate: '2026-05-17' }],
            ['PLANTED', { name: 'Earliest beans', seedSource: "Johnny's", lotNumber: 'L-14', plotId: 'plot-1', transplantDate: '2026-05-18', numberTransplanted: 20 }],
            ['RETIRED', { name: 'Earliest beans', seedSource: "Johnny's", lotNumber: 'L-14' }],
        ])("sends a %s planting's own fields on Update, then locks and reloads", async (currentStatus, body) => {
            const { wrapper, store } = await mountPage({ planting: aPlanting({ currentStatus }) });
            await wrapper.find('.fr-toggle-switch input').setValue(true);
            await edit(wrapper, 'name', 'Earliest beans');

            await buttonLabelled(wrapper, 'Update').trigger('click');
            await flushPromises();

            expect(store.updatePlanting).toHaveBeenCalledWith('planting-1', body);
            expect(wrapper.findComponent(PlantingDetailsTab).props('enableEdit')).toBe(false);
            expect(store.fetchPlantingById).toHaveBeenCalledTimes(2);
        });

        // A date picked in the details tab is a Date; it goes out as the day
        // picked, YYYY-MM-DD, not its UTC instant (backlog B19)
        it('sends a date picked in the details tab as the day picked', async () => {
            const { wrapper, store } = await mountPage({ planting: aPlanting({ currentStatus: 'STARTED' }) });
            await wrapper.find('.fr-toggle-switch input').setValue(true);
            await edit(wrapper, 'sowDate', new Date(2026, 3, 22));

            await buttonLabelled(wrapper, 'Update').trigger('click');

            expect(store.updatePlanting.mock.calls[0][1].sowDate).toBe('2026-04-22');
        });

        it('sends the edits made in the details tab', async () => {
            const { wrapper, store } = await mountPage();
            await wrapper.find('.fr-toggle-switch input').setValue(true);
            await edit(wrapper, 'name', 'Earliest beans');

            await buttonLabelled(wrapper, 'Update').trigger('click');

            expect(store.updatePlanting.mock.calls[0][1].name).toBe('Earliest beans');
        });

        // The store's toast says why; the edits stay, unlocked, to fix and send again
        it('stays unlocked, with the edits, and without reloading, when the Update fails', async () => {
            const { wrapper, store } = await mountPage();
            store.updatePlanting.mockRejectedValue(httpError(400));
            await wrapper.find('.fr-toggle-switch input').setValue(true);
            await edit(wrapper, 'name', 'Earliest beans');

            await buttonLabelled(wrapper, 'Update').trigger('click');
            await flushPromises();

            expect(store.updatePlanting).toHaveBeenCalledTimes(1);
            expect(wrapper.findComponent(PlantingDetailsTab).props('enableEdit')).toBe(true);
            expect(wrapper.findComponent(PlantingDetailsTab).props('planting').name).toBe('Earliest beans');
            expect(store.fetchPlantingById).toHaveBeenCalledTimes(1);
        });

        // A field put back as it was is no edit, and a date picked as a Date
        // is the same day as the service's string (backlog B26)
        it('offers Update only while something differs from the planting', async () => {
            const { wrapper } = await mountPage({ planting: aPlanting({ currentStatus: 'STARTED' }) });
            await wrapper.find('.fr-toggle-switch input').setValue(true);

            await edit(wrapper, 'name', 'Earliest beans');
            expect(updateEnabled(wrapper)).toBe(true);
            await edit(wrapper, 'name', 'Early beans');
            expect(updateEnabled(wrapper)).toBe(false);

            await edit(wrapper, 'sowDate', new Date(2026, 3, 20));
            expect(updateEnabled(wrapper)).toBe(false);
            await edit(wrapper, 'sowDate', new Date(2026, 3, 21));
            expect(updateEnabled(wrapper)).toBe(true);
        });

        // The service refuses to take a planting's number away. A cleared box is ''
        describe.each([['STARTED', 'numberSown'], ['PLANTED', 'numberTransplanted']])("a %s planting's %s", (currentStatus, field) => {
            const unlocked = async number => {
                const { wrapper } = await mountPage({ planting: aPlanting({ currentStatus, [field]: number }) });
                await wrapper.find('.fr-toggle-switch input').setValue(true);
                return wrapper;
            };

            it.each([[0], [''], [null], [-1], [1.5]])('holds back Update at %j, whatever else is edited', async number => {
                const wrapper = await unlocked(12);
                await edit(wrapper, 'name', 'Earliest beans');
                expect(updateEnabled(wrapper)).toBe(true);

                await edit(wrapper, field, number);

                expect(updateEnabled(wrapper)).toBe(false);
            });

            it('offers Update for another number, down to 1', async () => {
                const wrapper = await unlocked(12);

                await edit(wrapper, field, 1);

                expect(updateEnabled(wrapper)).toBe(true);
            });

            // from before a number was needed: the service lets it send the none it has
            it.each([[0], [null]])('offers Update for another edit when %j is what it has', async number => {
                const wrapper = await unlocked(number);

                await edit(wrapper, 'name', 'Earliest beans');

                expect(updateEnabled(wrapper)).toBe(true);
            });

            it('takes a box typed in and cleared again as the none it had', async () => {
                const wrapper = await unlocked(null);
                await edit(wrapper, 'name', 'Earliest beans');

                await edit(wrapper, field, '');

                expect(updateEnabled(wrapper)).toBe(true);
            });

            // the service refuses one kind of none for the other
            it('holds back Update when a 0 it had is cleared', async () => {
                const wrapper = await unlocked(0);
                await edit(wrapper, 'name', 'Earliest beans');

                await edit(wrapper, field, '');

                expect(updateEnabled(wrapper)).toBe(false);
            });
        });

        // Update sends neither number for these
        it.each(['CREATED', 'RETIRED'])('needs no number of a %s planting', async currentStatus => {
            const { wrapper } = await mountPage({
                planting: aPlanting({ currentStatus, numberSown: null, numberTransplanted: null }),
            });
            await wrapper.find('.fr-toggle-switch input').setValue(true);

            await edit(wrapper, 'name', 'Earliest beans');

            expect(updateEnabled(wrapper)).toBe(true);
        });
    });
});

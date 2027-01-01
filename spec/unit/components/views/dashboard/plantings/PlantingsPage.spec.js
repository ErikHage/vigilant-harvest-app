import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import { FrAutocomplete, FrSelect } from '@feral-auth/vue-components';
import PlantingsPage from '@/components/views/dashboard/plantings/PlantingsPage.vue';
import PlantingsTable from '@/components/plantings/PlantingsTable.vue';
import AddPlantingDialog from '@/components/plantings/AddPlantingDialog.vue';
import { useCommonStore, usePlantingsStore, usePlantsStore, usePlotsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { buttonLabelled, inputLabelled } from '../../../../../helpers/fields';
import { dialogTitled, findDialog } from '../../../../../helpers/dialogs';
import { apiError, serviceErrorBody } from '../../../../../helpers/http-errors';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

const plants = [{ plantId: 'plant-1', friendlyName: 'Provider bush bean' }];
const plantsById = { 'plant-1': plants[0] };
const plots = [{ plotId: 'plot-1', friendlyName: 'North bed' }];
const plotsById = { 'plot-1': plots[0] };
const plantings = [
    { plantingId: 'planting-1', name: 'Early beans', plantId: 'plant-1', plotId: 'plot-1', currentStatus: 'PLANTED', numberTransplanted: 10 },
    { plantingId: 'planting-2', name: 'Late beans', plantId: 'plant-1', currentStatus: 'CREATED' },
];

async function mountPage({ loadErrors = {}, plantsHeld = false } = {}) {
    const pinia = createTestingPinia({
        initialState: {
            common: { plantingYear: 2026 },
            plants: { plants, plantsById, ...loadErrors.plants },
            plots: { plots, plotsById, ...loadErrors.plots },
            plantings: { plantings, ...loadErrors.plantings },
        },
    });
    // The order the page loads things in
    const calls = [];
    const plantsStore = usePlantsStore(pinia);
    const plotsStore = usePlotsStore(pinia);
    const plantingsStore = usePlantingsStore(pinia);
    plantsStore.fetchPlants.mockImplementation(plantsHeld ? () => new Promise(() => {}) : async () => calls.push('plants'));
    plotsStore.fetchPlots.mockImplementation(async () => calls.push('plots'));
    plantingsStore.fetchPlantingsByYear.mockImplementation(async year => calls.push(`plantings ${year}`));
    const $router = { push: vi.fn() };

    const wrapper = mountWithPlugins(PlantingsPage, {
        global: { plugins: [pinia], mocks: { $router } },
        attachTo: document.body,
    });
    await flushPromises();
    return { wrapper, calls, $router, plantingsStore, commonStore: useCommonStore(pinia) };
}

describe('PlantingsPage', () => {
    it("loads the plants, the plots and the year's plantings", async () => {
        const { wrapper, calls } = await mountPage();

        expect(wrapper.find('h1').text()).toBe('Manage Plantings');
        expect(calls).toEqual(['plants', 'plots', 'plantings 2026']);
    });

    // The store drops another year's plantings only once it's asked for this
    // year's, and the table would show them until then (#97)
    it("asks for the year's plantings without waiting for the plants or plots", async () => {
        const { calls } = await mountPage({ plantsHeld: true });

        expect(calls).toEqual(['plots', 'plantings 2026']);
    });

    it('reloads it all on Refresh', async () => {
        const { wrapper, calls } = await mountPage();

        await buttonLabelled(wrapper, 'Refresh').trigger('click');
        await flushPromises();

        expect(calls).toEqual(['plants', 'plots', 'plantings 2026', 'plants', 'plots', 'plantings 2026']);
    });

    it('gives the table the plantings, plants and plots', async () => {
        const { wrapper } = await mountPage();

        const table = wrapper.findComponent(PlantingsTable);
        expect(table.props('plantings')).toEqual(plantings);
        expect(table.props('plantsMap')).toEqual(plantsById);
        expect(table.props('plotsMap')).toEqual(plotsById);
    });

    it('filters by the search and the status', async () => {
        const { wrapper } = await mountPage();
        const statusSelect = wrapper.findAllComponents(FrSelect).find(s => s.props('label') === 'Status Filter');
        expect(statusSelect.props('options')).toEqual(['CREATED', 'STARTED', 'PLANTED', 'RETIRED']);

        await inputLabelled(wrapper, 'Search...').setValue('beans');
        await statusSelect.setValue('CREATED');

        expect(wrapper.findComponent(PlantingsTable).props('filter')).toBe('beans');
        expect(wrapper.findComponent(PlantingsTable).props('statusFilter')).toBe('CREATED');
        expect(wrapper.text()).toContain('1 of 2 plantings');
    });

    it('goes to a planting from its row', async () => {
        const { wrapper, $router } = await mountPage();

        await buttonLabelled(wrapper.findAll('tbody tr')[0], `Open ${wrapper.find('tbody td').text()}`).trigger('click');

        expect($router.push).toHaveBeenCalledWith({ name: 'PlantingDetailsPage', params: { plantingId: 'planting-1' } });
    });

    it('opens the add dialog, with the plants', async () => {
        const { wrapper } = await mountPage();

        await buttonLabelled(wrapper, 'Add').trigger('click');
        await flushPromises();

        expect(findDialog('Add Planting')).toBeDefined();
        expect(wrapper.findComponent(AddPlantingDialog).props('plants')).toEqual(plants);
    });

    // It passed a planting and the plots too, which AddPlantingDialog doesn't
    // declare, so they fell through to its root as attributes (backlog B12)
    it('passes the dialog only what it declares', async () => {
        const { wrapper } = await mountPage();

        const dialog = wrapper.findComponent(AddPlantingDialog);
        expect(dialog.vm.$attrs).not.toHaveProperty('planting');
        expect(dialog.vm.$attrs).not.toHaveProperty('plots');
    });

    it("creates the planting in the selected year, closes the dialog, and reloads", async () => {
        const { wrapper, plantingsStore, calls } = await mountPage();
        await buttonLabelled(wrapper, 'Add').trigger('click');
        await flushPromises();
        await inputLabelled(dialogTitled('Add Planting'), 'Name').setValue('Fall beans');
        await wrapper.findComponent(AddPlantingDialog).findComponent(FrAutocomplete).setValue('plant-1');

        await buttonLabelled(dialogTitled('Add Planting'), 'Create').trigger('click');
        await flushPromises();

        expect(plantingsStore.createPlanting).toHaveBeenCalledWith(expect.objectContaining({
            name: 'Fall beans',
            plantingYear: 2026,
        }));
        expect(findDialog('Add Planting')).toBeUndefined();
        expect(calls.slice(3)).toEqual(['plants', 'plots', 'plantings 2026']);
    });

    it('keeps the dialog open, with the name, and says why, when the save fails', async () => {
        const { wrapper, plantingsStore, calls } = await mountPage();
        plantingsStore.createPlanting.mockRejectedValue(apiError(400, serviceErrorBody(400, 'name must be at most 255 characters')));
        await buttonLabelled(wrapper, 'Add').trigger('click');
        await flushPromises();
        await inputLabelled(dialogTitled('Add Planting'), 'Name').setValue('Fall beans');
        await wrapper.findComponent(AddPlantingDialog).findComponent(FrAutocomplete).setValue('plant-1');

        await buttonLabelled(dialogTitled('Add Planting'), 'Create').trigger('click');
        await flushPromises();

        expect(findDialog('Add Planting').text()).toContain('name must be at most 255 characters');
        expect(inputLabelled(dialogTitled('Add Planting'), 'Name').element.value).toBe('Fall beans');
        expect(calls).toHaveLength(3);
    });

    it('closes the dialog on Cancel', async () => {
        const { wrapper } = await mountPage();
        await buttonLabelled(wrapper, 'Add').trigger('click');
        await flushPromises();

        await buttonLabelled(dialogTitled('Add Planting'), 'Cancel').trigger('click');
        await flushPromises();

        expect(findDialog('Add Planting')).toBeUndefined();
    });

    it("shows the plantings, plants and plots stores' load errors", async () => {
        const { wrapper } = await mountPage({
            loadErrors: {
                plantings: { plantingsLoadError: 'error fetching plantings by year' },
                plants: { plantsLoadError: 'error fetching plants' },
                plots: { plotsLoadError: 'error fetching plots' },
            },
        });

        expect(loadErrorsShown(wrapper))
            .toEqual(['error fetching plantings by year', 'error fetching plants', 'error fetching plots']);
    });
});

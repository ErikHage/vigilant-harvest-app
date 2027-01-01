import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import { FrChip } from '@feral-auth/vue-components';
import HarvestsPage from '@/components/views/dashboard/harvests/HarvestsPage.vue';
import EditHarvestsDialog from '@/components/harvests/EditHarvestsDialog.vue';
import { ApiError } from '@/api/error-handler';
import { useHarvestsStore, usePlantingsStore, usePlantsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { buttonLabelled } from '../../../../../helpers/fields';
import { dialogTitled, findDialog } from '../../../../../helpers/dialogs';
import { aPlant } from '../../../../../helpers/plants';
import { aPlanting } from '../../../../../helpers/plantings';
import { aHarvest, filedOn, harvestTypes } from '../../../../../helpers/harvests';
import { serviceErrorBody } from '../../../../../helpers/http-errors';
import { loadErrorsShown } from '../../../../../helpers/load-errors';
import { chosenDay, dayInDiary, diaryDays } from '../../../../../helpers/diary';

const bean = aPlant();
const tomato = aPlant({ plantId: 'plant-2', friendlyName: 'Sungold tomato' });

const plantings = {
    'planting-1': aPlanting(),
    'planting-2': aPlanting({ plantingId: 'planting-2', plantId: 'plant-2', name: 'Sungold' }),
    'planting-3': aPlanting({ plantingId: 'planting-3', name: 'Late beans' }),
};

// The year's harvests, newest first, as the search sends them
const harvests = [
    aHarvest({ harvestId: 'h-1', plantingId: 'planting-1', quantity: 2 }),
    aHarvest({ harvestId: 'h-2', plantingId: 'planting-3', quantity: 3 }),
    aHarvest({ harvestId: 'h-3', plantingId: 'planting-1', quantity: 12, harvestTypeId: 3, harvestType: 'count' }),
    aHarvest({ harvestId: 'h-4', plantingId: 'planting-2', quantity: 25, harvestTypeId: 1, harvestType: 'unspecified' }),
    aHarvest({ harvestId: 'h-5', plantingId: 'planting-1', quantity: 1, harvestDate: filedOn('2026-07-09') }),
    aHarvest({ harvestId: 'h-6', plantingId: 'planting-2', quantity: 4, harvestTypeId: 1, harvestType: 'unspecified', harvestDate: filedOn('2026-07-01') }),
];

// The page reads a mounted() error through `errorHandler`, as an app would
async function mountPage({ state = {}, errorHandler, beforeMount = () => {} } = {}) {
    const pinia = createTestingPinia({
        initialState: {
            common: { plantingYear: 2026 },
            plants: { plantsById: { 'plant-1': bean, 'plant-2': tomato }, harvestTypes, ...state.plants },
            plantings: { plantingsById: plantings, ...state.plantings },
            harvests: { harvests, ...state.harvests },
        },
    });
    const stores = { plants: usePlantsStore(pinia), plantings: usePlantingsStore(pinia), harvests: useHarvestsStore(pinia) };
    beforeMount(stores);
    const wrapper = mountWithPlugins(HarvestsPage, {
        global: { plugins: [pinia], ...(errorHandler ? { config: { errorHandler } } : {}) },
        attachTo: document.body,
    });
    await flushPromises();
    return { wrapper, ...stores };
}

const timeline = wrapper => diaryDays(wrapper);
const selected = wrapper => chosenDay(wrapper);

// Each plant harvested on the selected day, with its totals by type
const plantGroups = wrapper => wrapper.findAll('.chip-row').map(group => [
    group.find('.plant-name').text(),
    group.findAll('.fr-chip').map(chip => chip.text()),
]);

async function clickDay(wrapper, day) {
    await dayInDiary(wrapper, day).trigger('click');
    await flushPromises();
}

async function togglePlant(wrapper, plantName) {
    await wrapper.findAll('.chip-row').find(group => group.find('.plant-name').text() === plantName)
        .find('.plant-toggle').trigger('click');
    await flushPromises();
}

const breakdown = wrapper => wrapper.findAll('.breakdown-row').map(row => row.text());

async function openEdit(wrapper) {
    await buttonLabelled(wrapper, 'Edit').trigger('click');
    await flushPromises();
    return dialogTitled('Edit Harvests');
}

async function press(dialog, label) {
    await buttonLabelled(dialog, label).trigger('click');
    await flushPromises();
}

describe('HarvestsPage', () => {
    describe('the timeline', () => {
        it("loads the plants, harvest types, and the year's harvests and plantings", async () => {
            const { plants, plantings: plantingsStore, harvests: harvestsStore } = await mountPage();

            expect(plants.fetchPlants).toHaveBeenCalledTimes(1);
            expect(plants.fetchHarvestTypes).toHaveBeenCalledTimes(1);
            expect(harvestsStore.searchHarvests).toHaveBeenCalledWith(2026);
            expect(plantingsStore.fetchPlantingsByYear).toHaveBeenCalledWith(2026);
        });

        it('lists the days with harvests, newest first, with a gap where days are skipped', async () => {
            const { wrapper } = await mountPage();

            expect(timeline(wrapper)).toEqual(['2026-07-10', '2026-07-09', '...', '2026-07-01']);
        });

        // The service sends a harvest's day as YYYY-MM-DD, and the page reads
        // it as that local day: not UTC midnight, which is the evening before
        // in New York (backlog A28)
        it('shows each harvest on the day filed', async () => {
            const { wrapper } = await mountPage({ state: { harvests: { harvests: [aHarvest({ harvestDate: filedOn('2026-07-10') })] } } });

            expect(timeline(wrapper)).toEqual(['2026-07-10']);
            expect(wrapper.find('h2').text()).toBe('2026-07-10');
        });

        it('opens on the newest day', async () => {
            const { wrapper } = await mountPage();

            expect(selected(wrapper)).toBe('2026-07-10');
            expect(wrapper.find('h2').text()).toBe('2026-07-10');
        });

        it('shows the day clicked, and ignores a click on a gap', async () => {
            const { wrapper } = await mountPage();

            await clickDay(wrapper, '2026-07-01');
            expect(wrapper.find('h2').text()).toBe('2026-07-01');
            expect(plantGroups(wrapper)).toEqual([['Sungold tomato', ['4']]]);

            await clickDay(wrapper, '...');
            expect(selected(wrapper)).toBe('2026-07-01');
        });

        it('moves between days with Older and Newer', async () => {
            const { wrapper } = await mountPage();

            await press(wrapper, 'Older');
            expect(selected(wrapper)).toBe('2026-07-09');
            await press(wrapper, 'Older');
            expect(wrapper.find('h2').text()).toBe('2026-07-01');
            expect(plantGroups(wrapper)).toEqual([['Sungold tomato', ['4']]]);

            await press(wrapper, 'Newer');
            expect(selected(wrapper)).toBe('2026-07-09');
        });

        // It asked for a day to be selected from an empty timeline (backlog
        // B31)
        it('says when the year has no harvests', async () => {
            const { wrapper } = await mountPage({ state: { harvests: { harvests: [] } } });

            expect(timeline(wrapper)).toEqual([]);
            expect(wrapper.find('.fr-diary__page').text()).toBe('No harvests in 2026.');
        });

        it("shows the harvests store's load error", async () => {
            const { wrapper } = await mountPage({
                state: { harvests: { harvestsLoadError: 'error searching harvests page' } },
            });

            expect(loadErrorsShown(wrapper)).toEqual(['error searching harvests page']);
        });

        it.each([
            ['plants', 'plantsLoadError', 'error fetching plants'],
            ['plants', 'harvestTypesLoadError', 'error fetching harvest types'],
            ['plantings', 'plantingsLoadError', 'error fetching plantings by year'],
        ])("shows the %s store's %s", async (store, field, message) => {
            const { wrapper } = await mountPage({ state: { [store]: { [field]: message } } });

            expect(loadErrorsShown(wrapper)).toEqual([message]);
        });

        // Each harvest shows without the names it can't find (backlog A19)
        it.each([
            ['plantings', { plantings: { plantingsById: {} } }],
            ['plants', { plants: { plantsById: {} } }],
        ])("shows the harvests when the %s aren't loaded", async (_, state) => {
            const errorHandler = vi.fn();
            const { wrapper } = await mountPage({ state, errorHandler });

            expect(errorHandler).not.toHaveBeenCalled();
            expect(timeline(wrapper)).toEqual(['2026-07-10', '2026-07-09', '...', '2026-07-01']);
            // the day's harvests, under one heading with no name
            expect(plantGroups(wrapper).map(([name]) => name)).toEqual(['']);
        });
    });

    describe('a day', () => {
        it('groups its harvests by plant, by name, with each type totalled, largest first', async () => {
            const { wrapper } = await mountPage();

            expect(plantGroups(wrapper)).toEqual([
                ['Provider bush bean', ['12 count', '5 pounds']],
                ['Sungold tomato', ['25']],
            ]);
        });

        // 1.1 + 2.2 is 3.3000000000000003 in JavaScript
        it('totals fractions to the hundredth', async () => {
            const { wrapper } = await mountPage({ state: { harvests: { harvests: [
                aHarvest({ harvestId: 'h-1', plantingId: 'planting-1', quantity: 1.1 }),
                aHarvest({ harvestId: 'h-2', plantingId: 'planting-3', quantity: 2.2 }),
            ] } } });

            expect(plantGroups(wrapper)).toEqual([['Provider bush bean', ['3.3 pounds']]]);
        });

        it.each([
            [1, 'blue'],
            [5, 'cyan'],
            [10, 'amber'],
            [20, 'orange'],
            [21, 'red'],
        ])('colours a total of %i as %s', async (quantity, colour) => {
            const { wrapper } = await mountPage({ state: { harvests: { harvests: [aHarvest({ quantity })] } } });

            expect(wrapper.findComponent(FrChip).props('color')).toBe(colour);
        });

        // The library pales a hue chip; .vivid keeps the hue itself, as the Overview's chips do
        it('keeps each total in its hue, not the paler one', async () => {
            const { wrapper } = await mountPage();

            expect(wrapper.findAllComponents(FrChip).every(chip => chip.classes('vivid'))).toBe(true);
        });

        it("shows a plant's harvests by planting when clicked, and hides them again", async () => {
            const { wrapper } = await mountPage();

            await togglePlant(wrapper, 'Provider bush bean');
            expect(breakdown(wrapper)).toEqual(['• Early beans – 2 pounds', '• Late beans – 3 pounds', '• Early beans – 12 count']);

            await togglePlant(wrapper, 'Provider bush bean');
            expect(breakdown(wrapper)).toEqual([]);
        });
    });

    describe('editing', () => {
        it("opens the dialog on the day's harvests, with their names, and the harvest types", async () => {
            const { wrapper } = await mountPage();

            await openEdit(wrapper);

            const dialog = wrapper.findComponent(EditHarvestsDialog);
            expect(dialog.props('harvests').map(h => [h.harvestId, h.plantingName, h.plantName])).toEqual([
                ['h-1', 'Early beans', 'Provider bush bean'],
                ['h-2', 'Late beans', 'Provider bush bean'],
                ['h-3', 'Early beans', 'Provider bush bean'],
                ['h-4', 'Sungold', 'Sungold tomato'],
            ]);
            expect(dialog.props('harvestTypes')).toEqual(harvestTypes);
        });

        it('saves the edits with the year, then closes and reloads, staying on the day', async () => {
            const { wrapper, harvests: store } = await mountPage();
            await clickDay(wrapper, '2026-07-09');
            const dialog = await openEdit(wrapper);
            await dialog.find('input[type=number]').setValue('3');

            await press(dialog, 'Update');

            expect(store.upsertHarvests).toHaveBeenCalledWith([
                { harvestId: 'h-5', plantingYear: 2026, plantingId: 'planting-1', quantity: 3, harvestDate: filedOn('2026-07-09'), harvestTypeId: 2 },
            ]);
            expect(findDialog('Edit Harvests')).toBeUndefined();
            expect(store.searchHarvests).toHaveBeenCalledTimes(2);
            expect(selected(wrapper)).toBe('2026-07-09');
        });

        it('goes to the newest day when the edited day has no harvests left', async () => {
            const { wrapper, harvests: store } = await mountPage();
            await clickDay(wrapper, '2026-07-09');
            store.searchHarvests.mockImplementationOnce(async () => {
                store.harvests = harvests.filter(h => h.harvestId !== 'h-5');
            });

            await press(await openEdit(wrapper), 'Update');

            expect(timeline(wrapper)).toEqual(['2026-07-10', '...', '2026-07-01']);
            expect(selected(wrapper)).toBe('2026-07-10');
        });

        it.each([
            ["the service's message, for a 400", new ApiError('Request failed', 400, serviceErrorBody(400, 'harvests[0].quantity must be greater than 0')), 'harvests[0].quantity must be greater than 0'],
            ['a general message, otherwise', new ApiError('Request failed', 500, ''), 'error updating harvests'],
        ])('stays open with the edits, and shows %s, when the save fails', async (_, failure, message) => {
            const { wrapper, harvests: store } = await mountPage({
                beforeMount: ({ harvests }) => harvests.upsertHarvests.mockRejectedValueOnce(failure),
            });
            const dialog = await openEdit(wrapper);
            await dialog.find('input[type=number]').setValue('5');

            await press(dialog, 'Update');

            expect(dialog.find('.fr-alert').text()).toBe(message);
            expect(dialog.find('input[type=number]').element.value).toBe('5');
            expect(store.searchHarvests).toHaveBeenCalledTimes(1);
        });

        // The app had no call to delete one (backlog B30)
        it('deletes the harvests removed, saves the rest, then reloads', async () => {
            const { wrapper, harvests: store } = await mountPage();
            const dialog = await openEdit(wrapper);
            const removeButtons = () => dialog.findAll('.harvest-row button');
            expect(removeButtons().length).toBeGreaterThan(0);

            await removeButtons()[0].trigger('click');
            await flushPromises();
            await press(dialog, 'Update');

            const removedId = store.deleteHarvest.mock.calls[0][0];
            expect(store.deleteHarvest).toHaveBeenCalledTimes(1);
            expect(store.upsertHarvests.mock.calls[0][0].map(h => h.harvestId)).not.toContain(removedId);
            expect(store.deleteHarvest.mock.invocationCallOrder[0]).toBeLessThan(store.upsertHarvests.mock.invocationCallOrder[0]);
            expect(findDialog('Edit Harvests')).toBeUndefined();
            expect(store.searchHarvests).toHaveBeenCalledTimes(2);
        });

        it('only deletes when every harvest of the day is removed', async () => {
            const { wrapper, harvests: store } = await mountPage();
            await clickDay(wrapper, '2026-07-09');
            const dialog = await openEdit(wrapper);

            await dialog.find('.harvest-row button').trigger('click');
            await flushPromises();
            await press(dialog, 'Update');

            expect(store.deleteHarvest).toHaveBeenCalledWith('h-5');
            expect(store.upsertHarvests).not.toHaveBeenCalled();
            expect(store.searchHarvests).toHaveBeenCalledTimes(2);
        });

        it('stays open, saving nothing, when a delete fails', async () => {
            const { wrapper, harvests: store } = await mountPage({
                beforeMount: ({ harvests }) => harvests.deleteHarvest.mockRejectedValueOnce(new ApiError('Request failed', 500, '')),
            });
            await clickDay(wrapper, '2026-07-09');
            const dialog = await openEdit(wrapper);

            await dialog.find('.harvest-row button').trigger('click');
            await flushPromises();
            await press(dialog, 'Update');

            expect(dialog.find('.fr-alert').text()).toBe('error deleting harvest');
            expect(store.upsertHarvests).not.toHaveBeenCalled();
            expect(store.searchHarvests).toHaveBeenCalledTimes(1);
            expect(findDialog('Edit Harvests')).toBeDefined();
        });

        it('closes on Cancel, without saving, and clears a failure for the next time', async () => {
            const { wrapper, harvests: store } = await mountPage({
                beforeMount: ({ harvests }) => harvests.upsertHarvests.mockRejectedValueOnce(new ApiError('Request failed', 500, '')),
            });
            let dialog = await openEdit(wrapper);
            await press(dialog, 'Update');

            await press(dialog, 'Cancel');

            expect(findDialog('Edit Harvests')).toBeUndefined();
            expect(store.upsertHarvests).toHaveBeenCalledTimes(1);
            dialog = await openEdit(wrapper);
            expect(dialog.find('.fr-alert').exists()).toBe(false);
        });

        it('drops cancelled edits', async () => {
            const { wrapper } = await mountPage();
            let dialog = await openEdit(wrapper);
            await dialog.find('input[type=number]').setValue('9');
            await press(dialog, 'Cancel');

            dialog = await openEdit(wrapper);

            expect(dialog.find('input[type=number]').element.value).toBe('2');
        });
    });
});

import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import { FrCheckbox, FrSelect, FrSpinner } from '@feral-auth/vue-components';
import PlantEditPage from '@/components/views/dashboard/plants/PlantEditPage.vue';
import TextBoxDialog from '@/components/utils/TextBoxDialog.vue';
import PlantTagsDialog from '@/components/plants/PlantTagsDialog.vue';
import ManagePlantSchedulesDialog from '@/components/plants/ManagePlantSchedulesDialog.vue';
import { usePlantsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { buttonLabelled, inputLabelled } from '../../../../../helpers/fields';
import { aPlant } from '../../../../../helpers/plants';
import { httpError } from '../../../../../helpers/http-errors';
import { loadErrorsShown } from '../../../../../helpers/load-errors';
import { lastMessage, messages } from '../../../../../helpers/notifications';

const categories = [
    {
        categoryId: 'category-1',
        categoryName: 'Legumes',
        subcategories: [
            { subcategoryId: 'subcategory-1', subcategoryName: 'Beans' },
            { subcategoryId: 'subcategory-2', subcategoryName: 'Peas' },
        ],
    },
    {
        categoryId: 'category-2',
        categoryName: 'Nightshades',
        subcategories: [{ subcategoryId: 'subcategory-3', subcategoryName: 'Tomatoes' }],
    },
];
const harvestTypes = [
    { harvestTypeId: 1, harvestTypeName: 'unspecified' },
    { harvestTypeId: 2, harvestTypeName: 'pounds' },
];

// Mounts the page on /plants/plant-1/edit. The store's fetches are stubs, so
// the plant is whatever plantsById holds
async function mountPage({ plantsById = { 'plant-1': aPlant() }, state = {}, beforeMount = () => {} } = {}) {
    const pinia = createTestingPinia({
        initialState: { plants: { plantsById, categories, harvestTypes, ...state } },
    });
    beforeMount(usePlantsStore(pinia));
    const $router = { push: vi.fn() };
    const wrapper = mountWithPlugins(PlantEditPage, {
        global: {
            plugins: [pinia],
            mocks: { $route: { params: { plantId: 'plant-1' } }, $router },
            // Its own spec covers the schedules dialog, which needs the
            // activity-schedules store
            stubs: { ManagePlantSchedulesDialog: true },
        },
        attachTo: document.body,
    });
    await flushPromises();
    return { wrapper, store: usePlantsStore(pinia), $router };
}

const select = (wrapper, label) => wrapper.findAllComponents(FrSelect).find(s => s.props('label') === label);
const button = (wrapper, label) => buttonLabelled(wrapper, label);
const enabled = (wrapper, label) => button(wrapper, label).attributes('disabled') === undefined;
const textBox = (wrapper, title) => wrapper.findAllComponents(TextBoxDialog).find(box => box.props('title') === title);

async function type(wrapper, label, value) {
    await inputLabelled(wrapper, label).setValue(value);
    await flushPromises();
}

async function update(wrapper) {
    await button(wrapper, 'Update').trigger('click');
    await flushPromises();
}

describe('PlantEditPage', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('loading', () => {
        it('loads the plant, the categories and the harvest types', async () => {
            const { store } = await mountPage();

            expect(store.fetchPlantById).toHaveBeenCalledWith('plant-1');
            expect(store.fetchPlantCategories).toHaveBeenCalledTimes(1);
            expect(store.fetchHarvestTypes).toHaveBeenCalledTimes(1);
        });

        it('fills the form from the plant', async () => {
            const { wrapper } = await mountPage();

            expect(wrapper.find('h1').text()).toBe('Provider bush bean');
            // the page's own subtitle, under its title: the library's test hook
            expect(wrapper.find('.fr-page-title__subtitle').text()).toBe('Legumes');
            expect(inputLabelled(wrapper, 'Id').element.value).toBe('plant-1');
            expect(inputLabelled(wrapper, 'Created At').element.value)
                .toBe(new Date('2026-03-01T13:00:00.000Z').toLocaleString());
            expect(inputLabelled(wrapper, 'Name').element.value).toBe('Provider bush bean');
            expect(inputLabelled(wrapper, 'Indoor Sow').element.value).toBe('0');
            expect(inputLabelled(wrapper, 'Planting Depth (in.)').element.value).toBe('1');
            expect(inputLabelled(wrapper, 'Family').element.value).toBe('Fabaceae');
            expect(wrapper.text()).toContain('A reliable bush bean.');
        });

        it("selects the plant's category, subcategory, lifespan type and harvest type", async () => {
            const { wrapper } = await mountPage();

            expect(select(wrapper, 'Category').props('modelValue')).toEqual(categories[0]);
            expect(select(wrapper, 'Subcategory').props('modelValue')).toBe('subcategory-1');
            expect(select(wrapper, 'Subcategory').props('options')).toEqual(categories[0].subcategories);
            expect(select(wrapper, 'Lifespan Type').props('modelValue')).toBe('Annual');
            expect(select(wrapper, 'Default Harvest Type').props('modelValue')).toBe(2);
        });

        it('selects the unspecified harvest type for a plant without one', async () => {
            const plant = aPlant({ harvesting: { ...aPlant().harvesting, defaultHarvestTypeId: null } });
            const { wrapper } = await mountPage({ plantsById: { 'plant-1': plant } });

            expect(select(wrapper, 'Default Harvest Type').props('modelValue')).toBe(1);
        });

        it("lists the plant's schedules, and goes to one from its name", async () => {
            const { wrapper, $router } = await mountPage();

            await buttonLabelled(wrapper, 'Beans').trigger('click');

            expect($router.push).toHaveBeenCalledWith({
                name: 'ActivityScheduleDetailsPage',
                params: { activityScheduleId: 'schedule-1' },
            });
        });

        it('shows the climbing height only for a plant that climbs', async () => {
            const { wrapper } = await mountPage();
            expect(wrapper.text()).not.toContain('Climbing Height (ft.)');

            await wrapper.findComponent(FrCheckbox).find('input').setValue(true);

            expect(wrapper.text()).toContain('Climbing Height (ft.)');
        });

        it("shows the plant's load error, and a spinner while loading", async () => {
            const { wrapper } = await mountPage({
                state: { loading: true, plantLoadError: 'error fetching plant' },
            });

            expect(loadErrorsShown(wrapper)).toEqual(['error fetching plant']);
            expect(wrapper.findComponent(FrSpinner).exists()).toBe(true);
        });

        // (backlog A10) The mount's own refresh isn't awaited, so a throw there
        // would fail the run as an unhandled rejection
        it("shows only the load error, without throwing, when the plant isn't loaded", async () => {
            const { wrapper } = await mountPage({
                plantsById: {},
                state: { plantLoadError: 'error fetching plant' },
            });

            await expect(wrapper.vm.refreshData()).resolves.toBeUndefined();
            expect(wrapper.text()).toBe('error fetching plant');
        });
    });

    describe('Update and Reset', () => {
        it('are disabled until something changes', async () => {
            const { wrapper } = await mountPage();

            expect(enabled(wrapper, 'Update')).toBe(false);
            expect(enabled(wrapper, 'Reset')).toBe(false);

            await type(wrapper, 'Name', 'Provider');

            expect(enabled(wrapper, 'Update')).toBe(true);
            expect(enabled(wrapper, 'Reset')).toBe(true);
        });

        it('count a change only in spaces at either end as no change', async () => {
            const { wrapper } = await mountPage();

            await type(wrapper, 'Name', '  Provider bush bean  ');

            expect(enabled(wrapper, 'Update')).toBe(false);
        });

        it.each([
            ['the depth', wrapper => type(wrapper, 'Planting Depth (in.)', '2')],
            ['the harvest type', wrapper => select(wrapper, 'Default Harvest Type').setValue(1)],
            ['the subcategory', wrapper => select(wrapper, 'Subcategory').setValue('subcategory-2')],
            ['a note', wrapper => textBox(wrapper, 'Growing Notes').props('onSubmit')('Water deeply.')],
            ['the tags', wrapper => wrapper.findComponent(PlantTagsDialog).props('onSubmit')(['Determinate'])],
        ])('are enabled by a change to %s', async (_, change) => {
            const { wrapper } = await mountPage();

            await change(wrapper);
            await flushPromises();

            expect(enabled(wrapper, 'Update')).toBe(true);
        });

        it('clears the subcategory when the category changes', async () => {
            const { wrapper } = await mountPage();

            await select(wrapper, 'Category').setValue(categories[1]);

            expect(select(wrapper, 'Subcategory').props('modelValue')).toBeNull();
            expect(select(wrapper, 'Subcategory').props('options')).toEqual(categories[1].subcategories);
        });

        it('sends the whole plant, trimmed, then reloads and says so', async () => {
            const { wrapper, store } = await mountPage();
            store.upsertPlant.mockResolvedValue();
            await type(wrapper, 'Name', '  Provider  ');
            await type(wrapper, 'Plant Spacing (in.)', '4');
            await select(wrapper, 'Subcategory').setValue('subcategory-2');
            await textBox(wrapper, 'Description').props('onSubmit')('Bush bean. ');

            await update(wrapper);

            // the service's plant has no seedSource; toHaveBeenCalledWith would
            // take an undefined one as absent (backlog B23)
            expect(store.upsertPlant.mock.calls[0][0]).not.toHaveProperty('seedSource');
            expect(store.upsertPlant).toHaveBeenCalledWith({
                plantId: 'plant-1',
                subcategoryId: 'subcategory-2',
                friendlyName: 'Provider',
                lifespanType: 'Annual',
                tags: ['Cold Tolerant', 'Container Friendly'],
                description: 'Bush bean.',
                taxonomy: { family: 'Fabaceae', genus: 'Phaseolus', species: 'vulgaris', cultivar: 'Black Valentine' },
                sowing: {
                    indoor: '0',
                    direct: '1',
                    germinationDaysRange: '7-10',
                    germinationTempRange: '70-85F',
                    sowingNotes: 'Sow after the last frost.',
                },
                planting: { depthInInches: 1, plantSpacingInches: 4, rowSpacingInches: 18, instructions: 'Rows north to south.' },
                growing: {
                    requiredSun: 'Full',
                    daysToMaturity: 50,
                    isClimbing: false,
                    climbingHeightFeet: null,
                    plantSize: '18 in',
                    growingNotes: 'Keep evenly moist.',
                },
                harvesting: {
                    defaultHarvestTypeId: 2,
                    fruitSize: '5 in',
                    shelfStability: 'A week, refrigerated',
                    harvestInstructions: 'Pick young.',
                },
            });
            expect(store.fetchPlantById).toHaveBeenCalledTimes(2);
            expect(lastMessage()).toEqual({ color: 'success', text: 'Updated successfully!' });
        });

        it.each([
            ['Indoor Sow', 'sowing.indoor', '6 weeks before last frost'],
            ['Direct Sow', 'sowing.direct', 'yes'],
            ['Germination Days', 'sowing.germinationDaysRange', '5-8'],
            ['Germination Temp', 'sowing.germinationTempRange', '65-80F'],
            ['Row Spacing (in.)', 'planting.rowSpacingInches', 24],
            ['Plant Size', 'growing.plantSize', '2 ft'],
            ['Fruit Size', 'harvesting.fruitSize', '6 in'],
            ['Shelf Stability', 'harvesting.shelfStability', 'Two weeks'],
            ['Family', 'taxonomy.family', 'Fabaceae (legumes)'],
            ['Genus', 'taxonomy.genus', 'Vigna'],
            ['Species', 'taxonomy.species', 'unguiculata'],
            ['Cultivar', 'taxonomy.cultivar', 'Kentucky Wonder'],
        ])('sends an edited %s', async (label, path, value) => {
            const { wrapper, store } = await mountPage();
            store.upsertPlant.mockResolvedValue();

            await type(wrapper, label, String(value));
            await update(wrapper);

            const [section, field] = path.split('.');
            expect(store.upsertPlant.mock.calls[0][0][section][field]).toBe(value);
        });

        it.each([
            ['Lifespan Type', 'Perennial', sent => sent.lifespanType],
            ['Required Sun', 'Part Sun (4-6 hours)', sent => sent.growing.requiredSun],
        ])('sends a chosen %s', async (label, value, read) => {
            const { wrapper, store } = await mountPage();
            store.upsertPlant.mockResolvedValue();

            await select(wrapper, label).setValue(value);
            await update(wrapper);

            expect(read(store.upsertPlant.mock.calls[0][0])).toBe(value);
        });

        it.each([
            ['Sowing Notes', sent => sent.sowing.sowingNotes],
            ['Planting Instructions', sent => sent.planting.instructions],
            ['Harvesting Instructions', sent => sent.harvesting.harvestInstructions],
        ])('sends what was written in its %s box', async (title, read) => {
            const { wrapper, store } = await mountPage();
            store.upsertPlant.mockResolvedValue();

            textBox(wrapper, title).props('onSubmit')('Written in the box.');
            await flushPromises();
            await update(wrapper);

            expect(read(store.upsertPlant.mock.calls[0][0])).toBe('Written in the box.');
        });

        it('sends the climbing height for a plant that climbs', async () => {
            const { wrapper, store } = await mountPage();
            store.upsertPlant.mockResolvedValue();

            await wrapper.findComponent(FrCheckbox).find('input').setValue(true);
            await type(wrapper, 'Climbing Height (ft.)', '7');
            await update(wrapper);

            expect(store.upsertPlant.mock.calls[0][0].growing).toMatchObject({ isClimbing: true, climbingHeightFeet: 7 });
        });

        it('sends a field the service left null as null', async () => {
            const plant = aPlant({ taxonomy: { family: null, genus: 'Phaseolus', species: 'vulgaris', cultivar: null } });
            const { wrapper, store } = await mountPage({ plantsById: { 'plant-1': plant } });
            store.upsertPlant.mockResolvedValue();

            await type(wrapper, 'Name', 'Provider');
            await update(wrapper);

            expect(store.upsertPlant.mock.calls[0][0].taxonomy).toMatchObject({ family: null, cultivar: null });
        });

        // PUT /plants is a full upsert, and the service would default a
        // missing harvest type to "unspecified" anyway (the page's comment)
        it('sends the unspecified harvest type when the choice is cleared', async () => {
            const { wrapper, store } = await mountPage();
            store.upsertPlant.mockResolvedValue();

            await select(wrapper, 'Default Harvest Type').setValue(null);
            await update(wrapper);

            expect(store.upsertPlant.mock.calls[0][0].harvesting.defaultHarvestTypeId).toBe(1);
        });

        // The service treats '' as "not given" for an optional number. It
        // once answered 500
        it('sends a cleared number box as an empty string', async () => {
            const { wrapper, store } = await mountPage();
            store.upsertPlant.mockResolvedValue();

            await type(wrapper, 'Days to Maturity', '');
            await update(wrapper);

            expect(store.upsertPlant.mock.calls[0][0].growing.daysToMaturity).toBe('');
        });

        it('stays as it is, without reloading, when the save fails', async () => {
            const { wrapper, store } = await mountPage();
            store.upsertPlant.mockRejectedValue(httpError(400));
            await type(wrapper, 'Name', 'Provider');

            await update(wrapper);

            expect(store.fetchPlantById).toHaveBeenCalledTimes(1);
            expect(inputLabelled(wrapper, 'Name').element.value).toBe('Provider');
            expect(messages()).toEqual([]);
        });

        it('puts the plant back on Reset', async () => {
            const { wrapper, store } = await mountPage();
            await type(wrapper, 'Name', 'Provider');

            await button(wrapper, 'Reset').trigger('click');
            await flushPromises();

            expect(store.fetchPlantById).toHaveBeenCalledTimes(2);
            expect(inputLabelled(wrapper, 'Name').element.value).toBe('Provider bush bean');
            expect(enabled(wrapper, 'Update')).toBe(false);
        });
    });

    describe('schedules', () => {
        it('gives the schedules dialog the plant and its schedules', async () => {
            const { wrapper } = await mountPage();

            const dialog = wrapper.findComponent(ManagePlantSchedulesDialog);
            expect(dialog.props('plantName')).toBe('Provider bush bean');
            expect(dialog.props('assignedSchedules')).toEqual(aPlant().activitySchedules);
        });

        it('assigns and unassigns the schedules, then reloads', async () => {
            const { wrapper, store } = await mountPage();

            await wrapper.findComponent(ManagePlantSchedulesDialog).props('onSubmit')(['schedule-3'], ['schedule-1']);
            await flushPromises();

            expect(store.updatePlantScheduleAssignment)
                .toHaveBeenCalledWith('plant-1', { assign: ['schedule-3'], unassign: ['schedule-1'] });
            expect(store.fetchPlantById).toHaveBeenCalledTimes(2);
        });

        // So the dialog, which waits for it, stays open
        it('rejects, without reloading, when the save fails', async () => {
            const { wrapper, store } = await mountPage();
            const err = httpError(500);
            store.updatePlantScheduleAssignment.mockRejectedValue(err);

            await expect(wrapper.findComponent(ManagePlantSchedulesDialog).props('onSubmit')(['schedule-3'], []))
                .rejects.toBe(err);

            expect(store.fetchPlantById).toHaveBeenCalledTimes(1);
        });

        // It reloads the plant, for its schedules, but not into the form
        // (backlog A17)
        it('keeps unsaved edits when the schedules are saved', async () => {
            const { wrapper, store } = await mountPage();
            await type(wrapper, 'Name', 'Provider');

            await wrapper.findComponent(ManagePlantSchedulesDialog).props('onSubmit')(['schedule-3'], []);
            await flushPromises();

            expect(store.fetchPlantById).toHaveBeenCalledTimes(2);
            expect(inputLabelled(wrapper, 'Name').element.value).toBe('Provider');
            expect(buttonLabelled(wrapper, 'Update').attributes('disabled')).toBeUndefined();
        });
    });
});

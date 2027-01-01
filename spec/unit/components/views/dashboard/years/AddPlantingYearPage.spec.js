import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import AddPlantingYearPage from '@/components/views/dashboard/years/AddPlantingYearPage.vue';
import { FrDateField } from '@feral-auth/vue-components';
import { useCommonStore, useMapsStore, usePlantingsStore, usePlantingYearsStore, usePlantsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { buttonLabelled, inputLabelled, typeInto } from '../../../../../helpers/fields';
import { calendarDay, dayShown, openCalendar, pickDay } from '../../../../../helpers/date-fields';
import { tableHeaders, tableRows } from '../../../../../helpers/tables';
import { dialogTitled, findDialog } from '../../../../../helpers/dialogs';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

const plantsById = {
    'plant-1': { plantId: 'plant-1', friendlyName: 'Provider bush bean', lifespanType: 'ANNUAL' },
    'plant-2': { plantId: 'plant-2', friendlyName: 'Asparagus', lifespanType: 'PERENNIAL' },
};
const previousPlantings = [
    { plantingId: 'planting-1', name: 'Asparagus bed', plantId: 'plant-2', currentStatus: 'PLANTED' },
    { plantingId: 'planting-2', name: 'Early beans', plantId: 'plant-1', currentStatus: 'STARTED' },
    { plantingId: 'planting-3', name: 'Late beans', plantId: 'plant-1', currentStatus: 'CREATED' },
    { plantingId: 'planting-4', name: 'Old beans', plantId: 'plant-1', currentStatus: 'RETIRED' },
    { plantingId: 'planting-5', name: 'Mystery', plantId: 'plant-9', currentStatus: 'PLANTED' },
];

// The previous year's maps, as GET /maps sends them, in no order the page relies on
const previousMaps = [
    { mapId: 'map-2', plantingYear: 2026, name: 'Side yard', description: null, lengthInInches: 150, widthInInches: 36 },
    { mapId: 'map-1', plantingYear: 2026, name: 'Back garden', description: 'Behind the house', lengthInInches: 480, widthInInches: 360 },
];

// The page proposes the year after the latest of `years`, as the calendar
// allows. The store's list of plantings is another year's, and stays so
const shownYearsPlantings = [
    { plantingId: 'planting-9', name: 'This year', plantId: 'plant-1', currentStatus: 'PLANTED' },
];

async function mountPage({
    today = '2026-11-07T12:00:00',
    years = [2025, 2026],
    yearsLoad = true,
    plantingYearsState = {},
    plantings = previousPlantings,
    maps = previousMaps,
} = {}) {
    vi.useFakeTimers({ now: new Date(today), toFake: ['Date'] });
    const pinia = createTestingPinia({
        initialState: {
            plantingYears: { plantingYears: years.map(plantingYear => ({ plantingYear })), ...plantingYearsState },
            plantings: { plantings: shownYearsPlantings },
            plants: { plantsById },
        },
    });
    usePlantingYearsStore(pinia).fetchPlantingYears.mockResolvedValue(yearsLoad);
    usePlantingsStore(pinia).plantingsOfYear.mockResolvedValue(plantings);
    useMapsStore(pinia).mapsOfYear.mockResolvedValue(maps);
    const $router = { push: vi.fn() };
    const wrapper = mountWithPlugins(AddPlantingYearPage, {
        global: { plugins: [pinia], mocks: { $router } },
        // for the confirmation dialog
        attachTo: document.body,
    });
    await flushPromises();
    return {
        wrapper,
        $router,
        plantingYearsStore: usePlantingYearsStore(pinia),
        plantingsStore: usePlantingsStore(pinia),
        plantsStore: usePlantsStore(pinia),
        mapsStore: useMapsStore(pinia),
    };
}

// The two lists, each in its own card: the maps first, then the plantings
const mapsCard = wrapper => wrapper.find('.maps-to-copy');
const plantingsCard = wrapper => wrapper.find('.plantings-to-carry');

// The checkbox that copies the map called `name`
function copyMap(wrapper, name) {
    const checkbox = wrapper.find(`input[aria-label="Copy ${name}"]`);

    if (!checkbox.exists()) {
        throw new Error(`no checkbox to copy "${name}"`);
    }
    return checkbox;
}

const mapsSelected = wrapper => ['Back garden', 'Side yard'].filter(name => copyMap(wrapper, name).element.checked);

// Sets a date in one of the page's two date fields, by its label, as a pick
// from its calendar does. A calendar opens on today's month, so a test
// that picks from it picks a day in November 2026
async function pickDate(wrapper, label, day) {
    const field = wrapper.findAllComponents(FrDateField).find(component => component.props('label') === label);
    field.vm.$emit('update:modelValue', day);
    await flushPromises();
}

// The checkbox that carries forward the planting called `name`
function carryForward(wrapper, name) {
    const checkbox = wrapper.find(`input[aria-label="Carry forward ${name}"]`);

    if (!checkbox.exists()) {
        throw new Error(`no checkbox to carry forward "${name}"`);
    }
    return checkbox;
}

const selected = wrapper => ['Asparagus bed', 'Mystery'].filter(name => carryForward(wrapper, name).element.checked);

// Both dates picked, so Create is on
async function pickDates(wrapper) {
    await pickDate(wrapper, 'Last Frost Date', '2027-05-10');
    await pickDate(wrapper, 'Target Planting Date', '2027-05-17');
}

async function clickCreate(wrapper) {
    await buttonLabelled(wrapper, 'Create New Planting Year').trigger('click');
    await flushPromises();
}

const dialogTitle = 'Carry nothing forward?';

describe('AddPlantingYearPage', () => {
    let mounted;

    afterEach(() => {
        mounted?.wrapper.unmount();
        mounted = undefined;
        vi.useRealTimers();
    });

    // Its own copy of the previous year's plantings, so the store's list, the
    // year chosen, is left alone
    it("loads the years, then the latest year's plantings, then the plants", async () => {
        const { plantingYearsStore, plantingsStore, plantsStore } = mounted = await mountPage();

        expect(plantingYearsStore.fetchPlantingYears).toHaveBeenCalledTimes(1);
        expect(plantingsStore.plantingsOfYear).toHaveBeenCalledWith(2026);
        expect(plantingsStore.fetchPlantingsByYear).not.toHaveBeenCalled();
        expect(plantingsStore.plantings).toEqual(shownYearsPlantings);
        expect(plantsStore.fetchPlants).toHaveBeenCalledTimes(1);
    });

    describe('maps to copy', () => {
        it("loads the latest year's maps, and leaves the store's list alone", async () => {
            const { mapsStore } = mounted = await mountPage();

            expect(mapsStore.mapsOfYear).toHaveBeenCalledWith(2026);
            expect(mapsStore.fetchMaps).not.toHaveBeenCalled();
        });

        it('lists the maps by name, with their sizes, above the plantings', async () => {
            const { wrapper } = mounted = await mountPage();

            expect(tableHeaders(mapsCard(wrapper))).toEqual(['', 'Map', 'Size']);
            expect(tableRows(mapsCard(wrapper))).toEqual([
                ['', 'Back garden', "40' × 30'"],
                ['', 'Side yard', "12' 6\" × 3'"],
            ]);
            const cards = wrapper.findAll('.maps-to-copy, .plantings-to-carry').map(card => card.classes());
            expect(cards[0]).toContain('maps-to-copy');
            expect(cards[1]).toContain('plantings-to-carry');
        });

        // keeping last year's layout is the usual case, unlike carrying a planting
        it('selects every map at first', async () => {
            const { wrapper } = mounted = await mountPage();

            expect(mapsSelected(wrapper)).toEqual(['Back garden', 'Side yard']);
            expect(mapsCard(wrapper).text()).toContain('2 of 2 selected');
            expect(buttonLabelled(mapsCard(wrapper), 'Deselect all').exists()).toBe(true);
        });

        it('deselects them all, then selects them all', async () => {
            const { wrapper } = mounted = await mountPage();

            await buttonLabelled(mapsCard(wrapper), 'Deselect all').trigger('click');
            expect(mapsSelected(wrapper)).toEqual([]);
            expect(mapsCard(wrapper).text()).toContain('0 of 2 selected');

            await buttonLabelled(mapsCard(wrapper), 'Select all').trigger('click');
            expect(mapsSelected(wrapper)).toEqual(['Back garden', 'Side yard']);
        });

        it('copies only the maps selected', async () => {
            const { wrapper, plantingYearsStore } = mounted = await mountPage();
            await pickDates(wrapper);
            await carryForward(wrapper, 'Asparagus bed').setValue(true);
            await copyMap(wrapper, 'Side yard').setValue(false);

            await clickCreate(wrapper);

            const [request] = plantingYearsStore.addPlantingYear.mock.calls[0];
            expect(request.copyMapIds).toEqual(['map-1']);
        });

        // starting fresh is a choice, but not one to confirm: the old maps stay in their year
        it('copies no map, with no confirmation, once each is deselected', async () => {
            const { wrapper, plantingYearsStore } = mounted = await mountPage();
            await pickDates(wrapper);
            await carryForward(wrapper, 'Asparagus bed').setValue(true);
            await buttonLabelled(mapsCard(wrapper), 'Deselect all').trigger('click');

            await clickCreate(wrapper);

            expect(findDialog(dialogTitle)).toBeUndefined();
            const [request] = plantingYearsStore.addPlantingYear.mock.calls[0];
            expect(request.copyMapIds).toEqual([]);
        });

        it('says when the year before has no maps', async () => {
            const { wrapper } = mounted = await mountPage({ maps: [] });

            expect(tableRows(mapsCard(wrapper))).toEqual([['No maps in 2026']]);
            expect(buttonLabelled(mapsCard(wrapper), 'Select all').attributes('disabled')).toBeDefined();
        });

        it("shows a load error when the maps can't be read", async () => {
            const { wrapper } = mounted = await mountPage({ maps: [] });
            useMapsStore().yearMapsLoadError = 'error fetching maps';
            await flushPromises();

            expect(loadErrorsShown(wrapper)).toContain('error fetching maps');
        });
    });

    it('proposes the year after the latest, carrying forward from it, and allows no change', async () => {
        const { wrapper } = mounted = await mountPage();

        expect(inputLabelled(wrapper, 'Previous Planting Year').element.value).toBe('2026');
        expect(inputLabelled(wrapper, 'New Planting Year').element.value).toBe('2027');
        expect(inputLabelled(wrapper, 'Previous Planting Year').attributes('readonly')).toBeDefined();
        expect(inputLabelled(wrapper, 'New Planting Year').attributes('readonly')).toBeDefined();
    });

    // It went by the calendar: in January 2027, with 2027 never added, it
    // proposed 2028, from 2027 (backlog B18)
    it("goes by the years that exist, not the calendar's", async () => {
        const { wrapper } = mounted = await mountPage({ today: '2027-01-15T12:00:00', years: [2025, 2026] });

        expect(inputLabelled(wrapper, 'Previous Planting Year').element.value).toBe('2026');
        expect(inputLabelled(wrapper, 'New Planting Year').element.value).toBe('2027');
    });

    it('proposes two years ahead of the calendar once next year exists', async () => {
        const { wrapper } = mounted = await mountPage({ years: [2026, 2027] });

        expect(inputLabelled(wrapper, 'Previous Planting Year').element.value).toBe('2027');
        expect(inputLabelled(wrapper, 'New Planting Year').element.value).toBe('2028');
    });

    it('passes over a year more than one past the calendar', async () => {
        const { wrapper, plantingsStore } = mounted = await mountPage({ years: [2026, 2099] });

        expect(inputLabelled(wrapper, 'New Planting Year').element.value).toBe('2027');
        expect(plantingsStore.plantingsOfYear).toHaveBeenCalledWith(2026);
    });

    it('proposes this calendar year, carrying nothing forward, with no years', async () => {
        const { wrapper, plantingYearsStore, plantingsStore } = mounted = await mountPage({ years: [] });
        await pickDate(wrapper, 'Last Frost Date', '2026-05-10');
        await pickDate(wrapper, 'Target Planting Date', '2026-05-17');

        expect(inputLabelled(wrapper, 'Previous Planting Year').element.value).toBe('');
        expect(inputLabelled(wrapper, 'New Planting Year').element.value).toBe('2026');
        expect(plantingsStore.plantingsOfYear).not.toHaveBeenCalled();
        expect(tableRows(plantingsCard(wrapper))).toEqual([['No previous year to carry forward from']]);

        await clickCreate(wrapper);

        // there was never anything to carry, so nothing to confirm
        expect(findDialog(dialogTitle)).toBeUndefined();
        const [request] = plantingYearsStore.addPlantingYear.mock.calls[0];
        expect(request).toEqual({ plantingYear: 2026, lastFrostDate: '2026-05-10', targetPlantingDate: '2026-05-17' });
        expect(tableRows(mapsCard(wrapper))).toEqual([['No previous year to copy from']]);
    });

    it("proposes nothing, and doesn't offer Create, when the years don't load", async () => {
        const { wrapper, plantingsStore } = mounted = await mountPage({ yearsLoad: false });
        await pickDate(wrapper, 'Last Frost Date', '2027-05-10');
        await pickDate(wrapper, 'Target Planting Date', '2027-05-17');

        expect(inputLabelled(wrapper, 'New Planting Year').element.value).toBe('');
        expect(plantingsStore.plantingsOfYear).not.toHaveBeenCalled();
        expect(buttonLabelled(wrapper, 'Create New Planting Year').attributes('disabled')).toBeDefined();
    });

    // Only PLANTED plantings are listed, as only they can be carried forward.
    // The heading said "not retired" (backlog B17)
    it('lists only the planted plantings, with their plant and lifespan', async () => {
        const { wrapper } = mounted = await mountPage();

        expect(wrapper.text()).toContain('Plantings to carry forward (planted)');
        expect(tableRows(plantingsCard(wrapper))).toEqual([
            ['', 'Asparagus bed', 'Asparagus', 'PERENNIAL', 'PLANTED'],
            ['', 'Mystery', '', '', 'PLANTED'],
        ]);
    });

    it('heads the table of plantings', async () => {
        const { wrapper } = mounted = await mountPage();

        expect(tableHeaders(plantingsCard(wrapper))).toEqual(['', 'Planting', 'Plant', 'Lifespan', 'Status']);
    });

    // on a phone, rather than end in an ellipsis
    it("wraps the table card's long title", async () => {
        const { wrapper } = mounted = await mountPage();

        const card = wrapper.findAll('.fr-card').find(c => c.text().includes('Plantings to carry forward (planted)'));
        expect(card.classes()).toContain('fr-card--wrap-title');
    });

    it('says when the year before had nothing planted', async () => {
        const { wrapper } = mounted = await mountPage({ plantings: [] });

        expect(tableRows(plantingsCard(wrapper))).toEqual([['Nothing planted in 2026']]);
        expect(buttonLabelled(plantingsCard(wrapper), 'Select all').attributes('disabled')).toBeDefined();
    });

    it("picks each date from its field's calendar", async () => {
        const { wrapper } = mounted = await mountPage();

        await pickDay(wrapper, 'last-frost-date', '2026-11-20');
        await pickDay(wrapper, 'year-target-planting-date', '2026-11-27');

        expect(dayShown(wrapper, 'last-frost-date')).toBe('Nov 20, 2026');
        expect(dayShown(wrapper, 'year-target-planting-date')).toBe('Nov 27, 2026');
    });

    it('opens a calendar on the date already picked', async () => {
        const { wrapper } = mounted = await mountPage();
        await pickDate(wrapper, 'Last Frost Date', '2027-05-10');

        await openCalendar(wrapper, 'last-frost-date');

        expect(calendarDay('last-frost-date', '2027-05-10').getAttribute('aria-pressed')).toBe('true');
    });

    it('selects none of them at first', async () => {
        const { wrapper } = mounted = await mountPage();

        expect(selected(wrapper)).toEqual([]);
        expect(plantingsCard(wrapper).text()).toContain('0 of 2 selected');
        expect(buttonLabelled(plantingsCard(wrapper), 'Select all').exists()).toBe(true);
    });

    it('selects and deselects a planting by its checkbox', async () => {
        const { wrapper } = mounted = await mountPage();

        await carryForward(wrapper, 'Mystery').setValue(true);
        expect(selected(wrapper)).toEqual(['Mystery']);
        expect(plantingsCard(wrapper).text()).toContain('1 of 2 selected');

        await carryForward(wrapper, 'Mystery').setValue(false);
        expect(selected(wrapper)).toEqual([]);
    });

    it('selects them all, then deselects them all', async () => {
        const { wrapper } = mounted = await mountPage();
        await carryForward(wrapper, 'Mystery').setValue(true);

        await buttonLabelled(plantingsCard(wrapper), 'Select all').trigger('click');
        expect(selected(wrapper)).toEqual(['Asparagus bed', 'Mystery']);
        expect(plantingsCard(wrapper).text()).toContain('2 of 2 selected');

        await buttonLabelled(plantingsCard(wrapper), 'Deselect all').trigger('click');
        expect(selected(wrapper)).toEqual([]);
        expect(buttonLabelled(plantingsCard(wrapper), 'Select all').exists()).toBe(true);
    });

    it('offers to deselect them all once each is selected by hand', async () => {
        const { wrapper } = mounted = await mountPage();

        await carryForward(wrapper, 'Asparagus bed').setValue(true);
        await carryForward(wrapper, 'Mystery').setValue(true);

        expect(buttonLabelled(plantingsCard(wrapper), 'Deselect all').exists()).toBe(true);
    });

    it('carries forward only the plantings selected', async () => {
        const { wrapper, plantingYearsStore } = mounted = await mountPage();
        await pickDates(wrapper);
        await buttonLabelled(plantingsCard(wrapper), 'Select all').trigger('click');
        await carryForward(wrapper, 'Mystery').setValue(false);

        await clickCreate(wrapper);

        expect(findDialog(dialogTitle)).toBeUndefined();
        const [request] = plantingYearsStore.addPlantingYear.mock.calls[0];
        expect(request.carryForwardPlantingIds).toEqual(['planting-1']);
    });

    it('asks for confirmation before carrying nothing forward, and Cancel adds nothing', async () => {
        const { wrapper, plantingYearsStore, $router } = mounted = await mountPage();
        await pickDates(wrapper);

        await clickCreate(wrapper);
        expect(plantingYearsStore.addPlantingYear).not.toHaveBeenCalled();

        await buttonLabelled(dialogTitled(dialogTitle), 'Cancel').trigger('click');
        await flushPromises();

        expect(findDialog(dialogTitle)).toBeUndefined();
        expect(plantingYearsStore.addPlantingYear).not.toHaveBeenCalled();
        expect($router.push).not.toHaveBeenCalled();
    });

    it('carries nothing forward once confirmed', async () => {
        const { wrapper, plantingYearsStore, $router } = mounted = await mountPage();
        await pickDates(wrapper);
        await clickCreate(wrapper);

        await typeInto(dialogTitled(dialogTitle), 'Confirmation', 'carry nothing forward');
        await buttonLabelled(dialogTitled(dialogTitle), 'Create without plantings').trigger('click');
        await flushPromises();

        expect(findDialog(dialogTitle)).toBeUndefined();
        expect(plantingYearsStore.addPlantingYear).toHaveBeenCalledWith({
            previousPlantingYear: 2026,
            carryForwardPlantingIds: [],
            copyMapIds: ['map-1', 'map-2'],
            plantingYear: 2027,
            lastFrostDate: '2027-05-10',
            targetPlantingDate: '2027-05-17',
        });
        expect($router.push).toHaveBeenCalledWith({ name: 'PlantingYearsPage' });
        // so the dashboard offers the new year (#28)
        expect(useCommonStore().fetchPlantingYears).toHaveBeenCalledTimes(1);
    });

    // A perennial retired by mistake would leave nothing to carry, so it is
    // confirmed even then
    it('asks for confirmation when the year before had nothing planted', async () => {
        const { wrapper, plantingYearsStore } = mounted = await mountPage({ plantings: [] });
        await pickDates(wrapper);

        await clickCreate(wrapper);

        expect(dialogTitled(dialogTitle)).toBeDefined();
        expect(plantingYearsStore.addPlantingYear).not.toHaveBeenCalled();
    });

    it('goes to a planting from its name', async () => {
        const { wrapper, $router } = mounted = await mountPage();

        await buttonLabelled(wrapper, 'Asparagus bed').trigger('click');

        expect($router.push).toHaveBeenCalledWith({ name: 'PlantingDetailsPage', params: { plantingId: 'planting-1' } });
    });

    it('shows each date once it is picked, and Not set before', async () => {
        const { wrapper } = mounted = await mountPage();
        const shown = () => ['Last Frost Date', 'Target Planting Date']
            .map(label => inputLabelled(wrapper, label).element.value);
        expect(shown()).toEqual(['', '']);
        expect(inputLabelled(wrapper, 'Last Frost Date').attributes('placeholder')).toBe('Not set');

        await pickDate(wrapper, 'Last Frost Date', '2027-05-10');
        await pickDate(wrapper, 'Target Planting Date', '2027-05-17');

        expect(shown()).toEqual(['May 10, 2027', 'May 17, 2027']);
    });

    it('adds the year with the picked dates, then goes to the years page', async () => {
        const { wrapper, plantingYearsStore, $router } = mounted = await mountPage();
        await pickDates(wrapper);
        await carryForward(wrapper, 'Asparagus bed').setValue(true);

        await clickCreate(wrapper);

        expect(plantingYearsStore.addPlantingYear).toHaveBeenCalledWith({
            previousPlantingYear: 2026,
            carryForwardPlantingIds: ['planting-1'],
            copyMapIds: ['map-1', 'map-2'],
            plantingYear: 2027,
            lastFrostDate: '2027-05-10',
            targetPlantingDate: '2027-05-17',
        });
        expect($router.push).toHaveBeenCalledWith({ name: 'PlantingYearsPage' });
    });

    // A picked date is sent as the day picked, YYYY-MM-DD, whatever the
    // timezone. As its UTC instant, it was the day before east of Greenwich
    // (backlog B19)
    it('sends a picked date as the day picked', async () => {
        const { wrapper, plantingYearsStore } = mounted = await mountPage();
        await pickDates(wrapper);
        await carryForward(wrapper, 'Asparagus bed').setValue(true);

        await clickCreate(wrapper);

        const [request] = plantingYearsStore.addPlantingYear.mock.calls[0];
        expect(request).toMatchObject({ lastFrostDate: '2027-05-10', targetPlantingDate: '2027-05-17' });
    });

    // It loads the plantings and plants it carries forward, so their failures show here too
    it.each([
        ['plantingsStore', 'yearPlantingsLoadError', 'error fetching plantings by year'],
        ['plantsStore', 'plantsLoadError', 'error fetching plants'],
    ])("shows the %s's %s", async (store, field, message) => {
        mounted = await mountPage();

        mounted[store].$patch({ [field]: message });
        await flushPromises();

        expect(loadErrorsShown(mounted.wrapper)).toEqual([message]);
    });

    // The store's toast says why
    it('stays put when adding fails', async () => {
        const { wrapper, plantingYearsStore, $router } = mounted = await mountPage();
        plantingYearsStore.addPlantingYear.mockRejectedValue(new Error('Request failed with status code 400'));
        await pickDates(wrapper);
        await carryForward(wrapper, 'Asparagus bed').setValue(true);

        await clickCreate(wrapper);

        expect(plantingYearsStore.addPlantingYear).toHaveBeenCalledTimes(1);
        expect(useCommonStore().fetchPlantingYears).not.toHaveBeenCalled();
        expect($router.push).not.toHaveBeenCalled();
    });

    // The service requires both dates (backlog A14)
    it('offers Create only once both dates are picked', async () => {
        const { wrapper } = mounted = await mountPage();
        const create = () => buttonLabelled(wrapper, 'Create New Planting Year');
        expect(create().attributes('disabled')).toBeDefined();

        await pickDate(wrapper, 'Last Frost Date', '2027-05-10');
        expect(create().attributes('disabled')).toBeDefined();

        await pickDate(wrapper, 'Target Planting Date', '2027-05-17');
        expect(create().attributes('disabled')).toBeUndefined();
    });
});

import { reactive } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { FrAutocomplete, FrDateField, FrSelect } from '@feral-auth/vue-components';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled, inputLabelled } from '../../../helpers/fields';
import { calendarDay, dayShown, openCalendar, pickDay } from '../../../helpers/date-fields';
import { aPlanting } from '../../../helpers/plantings';
import PlantingDetailsTab from '@/components/plantings/PlantingDetailsTab.vue';

const plants = () => [
    { plantId: 'plant-2', friendlyName: 'cherokee Purple' },
    { plantId: 'plant-1', friendlyName: 'Provider bush bean' },
];
const plots = () => [
    { plotId: 'plot-2', friendlyName: 'south bed' },
    { plotId: 'plot-1', friendlyName: 'North bed' },
];

// The page passes its copy of the planting, which the tab edits in place. A
// test that opens a date's calendar attaches it, for the calendar's sake
function mountTab({ planting = aPlanting(), enableEdit = false, attach = false, ...props } = {}) {
    const $router = { push: vi.fn() };
    const wrapper = mountWithPlugins(PlantingDetailsTab, {
        props: { planting, plants: plants(), plots: plots(), enableEdit, ...props },
        global: { mocks: { $router } },
        ...(attach ? { attachTo: document.body } : {}),
    });
    return { wrapper, planting, $router };
}

const disabled = (wrapper, label) => inputLabelled(wrapper, label).attributes('disabled') !== undefined;
// Each date's field, by its label, and its id
const dateIds = { 'Target Planting Date': 'target-planting-date', 'Date sown': 'sow-date', 'Date planted': 'transplant-date' };
const dateFields = wrapper => Object.fromEntries(wrapper.findAllComponents(FrDateField)
    .map(field => [field.props('label'), field]));
const shownDates = wrapper => Object.values(dateIds).map(id => dayShown(wrapper, id));
const openDates = wrapper => Object.entries(dateFields(wrapper))
    .filter(([, field]) => !field.props('disabled')).map(([label]) => label);

describe('PlantingDetailsTab', () => {
    let warn;

    beforeEach(() => {
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('shows nothing without a planting', () => {
        const { wrapper } = mountTab({ planting: null });

        expect(wrapper.text()).toBe('');
    });

    it("shows the planting's fields", () => {
        const { wrapper } = mountTab();

        expect(inputLabelled(wrapper, 'Name').element.value).toBe('Early beans');
        expect(inputLabelled(wrapper, 'source').element.value).toBe("Johnny's");
        expect(inputLabelled(wrapper, 'Lot#').element.value).toBe('L-14');
        expect(inputLabelled(wrapper, 'Current Planting Year').element.value).toBe('2026');
        expect(inputLabelled(wrapper, 'Transplant Lead Time (weeks)').element.value).toBe('3');
        expect(inputLabelled(wrapper, 'Number Sown').element.value).toBe('24');
        expect(inputLabelled(wrapper, 'Number Planted').element.value).toBe('20');
        expect(inputLabelled(wrapper, 'Created At').element.value).toBe(new Date('2026-03-01T18:00:00Z').toLocaleString());
        expect(wrapper.findComponent(FrAutocomplete).props('modelValue')).toBe('plant-1');
        expect(wrapper.findComponent(FrSelect).props('modelValue')).toBe('plot-1');
    });

    // The dates are YYYY-MM-DD strings, which dayjs reads as local days
    it('shows the target, sow and planting dates as given', () => {
        const { wrapper } = mountTab();

        expect(shownDates(wrapper)).toEqual(['May 17, 2026', 'Apr 20, 2026', 'May 18, 2026']);
    });

    it('shows -- for a date not set', () => {
        const { wrapper } = mountTab({ planting: aPlanting({ sowDate: null, transplantDate: null, targetPlantingDate: null }) });

        expect(shownDates(wrapper)).toEqual(['', '', '']);
        expect(Object.values(dateIds).map(id => wrapper.find(`[id="${id}"]`).attributes('placeholder')))
            .toEqual(['--', '--', '--']);
    });

    it.each([
        [[2026], '2026'],
        [[2024, 2025, 2026], '2024 - 2026'],
        [[], ''],
        [undefined, ''],
    ])('shows planting years %j as %j', (plantingYears, shown) => {
        const { wrapper } = mountTab({ planting: aPlanting({ plantingYears }) });

        expect(inputLabelled(wrapper, 'Planting Years').element.value).toBe(shown);
    });

    // It sorts the arrays it was given, in place: the stores' lists (B21)
    // It sorts copies (backlog B21)
    it('offers the plants and plots by name, ignoring case, leaving the arrays it was given as they were', () => {
        const givenPlants = plants();
        const givenPlots = plots();

        const { wrapper } = mountTab({ plants: givenPlants, plots: givenPlots });

        expect(wrapper.findComponent(FrAutocomplete).props('options').map(p => p.plantId)).toEqual(['plant-2', 'plant-1']);
        expect(wrapper.findComponent(FrSelect).props('options').map(p => p.plotId)).toEqual(['plot-1', 'plot-2']);
        expect(givenPlants).toEqual(plants());
        expect(givenPlots).toEqual(plots());
    });

    it('locks every field until editing is enabled', () => {
        const { wrapper } = mountTab();

        for (const label of ['Name', 'source', 'Lot#', 'Transplant Lead Time (weeks)', 'Number Sown', 'Number Planted']) {
            expect(disabled(wrapper, label)).toBe(true);
        }
        expect(openDates(wrapper)).toEqual([]);
    });

    // Name, source and lot are editable in every status; the rest only in the
    // status they belong to
    it.each([
        ['CREATED', ['Name', 'source', 'Lot#', 'Transplant Lead Time (weeks)'], ['Target Planting Date']],
        ['STARTED', ['Name', 'source', 'Lot#', 'Number Sown'], ['Target Planting Date', 'Date sown']],
        ['PLANTED', ['Name', 'source', 'Lot#', 'Number Planted'], ['Date planted']],
        ['RETIRED', ['Name', 'source', 'Lot#'], []],
    ])('when %s and unlocked, opens only its own fields', (status, openFields, openDateFields) => {
        const { wrapper } = mountTab({ planting: aPlanting({ currentStatus: status }), enableEdit: true });

        const fields = ['Name', 'source', 'Lot#', 'Transplant Lead Time (weeks)', 'Number Sown', 'Number Planted'];
        expect(fields.filter(label => !disabled(wrapper, label))).toEqual(openFields);
        expect(openDates(wrapper)).toEqual(openDateFields);
        expect(wrapper.findComponent(FrAutocomplete).props('disabled')).toBe(status !== 'CREATED');
        expect(wrapper.findComponent(FrSelect).props('disabled')).toBe(status !== 'PLANTED');
    });

    it('greys out the dates it locks: their fields are disabled', () => {
        const { wrapper } = mountTab({ planting: aPlanting({ currentStatus: 'STARTED' }), enableEdit: true });

        expect(Object.keys(dateIds).filter(label => disabled(wrapper, label))).toEqual(['Date planted']);
    });

    it('follows the page unlocking editing', async () => {
        const { wrapper } = mountTab();

        await wrapper.setProps({ enableEdit: true });

        expect(disabled(wrapper, 'Name')).toBe(false);
    });

    it("edits the page's copy of the planting directly", async () => {
        const { wrapper, planting } = mountTab({ enableEdit: true });

        await inputLabelled(wrapper, 'Name').setValue('Earliest beans');
        await inputLabelled(wrapper, 'Number Planted').setValue('18');
        await wrapper.findComponent(FrSelect).setValue('plot-2');

        expect(planting).toMatchObject({ name: 'Earliest beans', numberTransplanted: 18, plotId: 'plot-2' });
    });

    it.each([
        ['source', 'seedSource', 'Baker Creek', 'RETIRED'],
        ['Lot#', 'lotNumber', 'L-99', 'RETIRED'],
        ['Transplant Lead Time (weeks)', 'leadTimeWeeks', 4, 'CREATED'],
        ['Number Sown', 'numberSown', 30, 'STARTED'],
    ])('edits %s in the copy', async (label, field, value, currentStatus) => {
        const { wrapper, planting } = mountTab({ planting: aPlanting({ currentStatus }), enableEdit: true });

        await inputLabelled(wrapper, label).setValue(String(value));

        expect(planting[field]).toBe(value);
    });

    it('changes the plant in the copy, for a created planting', async () => {
        const { wrapper, planting } = mountTab({ planting: aPlanting({ currentStatus: 'CREATED' }), enableEdit: true });

        await wrapper.findComponent(FrAutocomplete).setValue('plant-2');

        expect(planting.plantId).toBe('plant-2');
    });

    it.each([
        // a day in the month of the planting's date, where its calendar opens
        ['Target Planting Date', 'targetPlantingDate', 'CREATED', '2026-05-02'],
        ['Date sown', 'sowDate', 'STARTED', '2026-04-02'],
        ['Date planted', 'transplantDate', 'PLANTED', '2026-05-02'],
    ])('sets the day picked in %s, as YYYY-MM-DD', async (label, field, status, day) => {
        const { wrapper, planting } = mountTab({ planting: aPlanting({ currentStatus: status }), enableEdit: true, attach: true });

        await pickDay(wrapper, dateIds[label], day);

        expect(planting[field]).toBe(day);
        wrapper.unmount();
    });

    it("goes to the planting's plant from the sprout button", async () => {
        const { wrapper, $router } = mountTab();

        await buttonLabelled(wrapper, 'Open Plant').trigger('click');

        expect($router.push).toHaveBeenCalledWith({ name: 'PlantDetailsPage', params: { plantId: 'plant-1' } });
    });

    // Its handler only logged: there's no plot page to go to (backlog B12)
    it('has no plot button', () => {
        const { wrapper } = mountTab();

        expect(wrapper.find('.mdi-vector-square').exists()).toBe(false);
    });

    // The service sends dates as YYYY-MM-DD strings, which the date fields
    // take as they are, so Vue has nothing to warn about (backlog B25)
    it('gives the date fields their days, YYYY-MM-DD', () => {
        const { wrapper } = mountTab();

        const given = Object.entries(dateFields(wrapper)).map(([label, field]) => [label, field.props('modelValue')]);
        expect(given).toEqual([
            ['Target Planting Date', '2026-05-17'],
            ['Date sown', '2026-04-20'],
            ['Date planted', '2026-05-18'],
        ]);
        expect(warn).not.toHaveBeenCalled();
    });

    // The page renders this tab before its copy of the planting is filled, so
    // the fields are created with no dates. Each calendar opens marking the
    // planting's date as it is then (backlog A21)
    it("opens each calendar on the planting's date, though it arrived later", async () => {
        // reactive, as the page's copy is, so the tab sees the date arrive
        const planting = reactive(aPlanting({ currentStatus: 'STARTED', sowDate: null }));
        const { wrapper } = mountTab({ planting, enableEdit: true, attach: true });
        planting.sowDate = '2026-04-20';
        await flushPromises();
        expect(shownDates(wrapper)[1]).toBe('Apr 20, 2026');

        await openCalendar(wrapper, 'sow-date');

        expect(calendarDay('sow-date', '2026-04-20').getAttribute('aria-pressed')).toBe('true');
        wrapper.unmount();
    });
});

import { mountWithPlugins } from '../../../helpers/mount';
import { tableHeaders, tableRows as everyRow } from '../../../helpers/tables';
import { FrCheckbox, FrText, FrTooltip } from '@feral-auth/vue-components';
import PlanningTable from '@/components/planning/PlanningTable.vue';

// Planning items as GET /planning/:year sends them. plannedActionDay is a day
// of the year; an indoor sowing with no lead time has neither field. Today is
// March 6, 2026, day 65, so day 60 (March 1) was 5 days ago
const TODAY_NUMBER = 65;
const items = [
    { plantingId: 'planting-1', plantingName: 'Early beans', plantId: 'plant-1', plantName: 'Provider bush bean', plannedActionDay: 60, daysUntilAction: -5 },
    { plantingId: 'planting-2', plantingName: 'Sungold', plantId: 'plant-2', plantName: 'Sungold tomato', plannedActionDay: undefined, daysUntilAction: undefined },
];

// The plantings' rows. A group's heading row has no cells, only a heading
const tableRows = wrapper => everyRow(wrapper).filter(cells => cells.length > 0);
const headings = wrapper => wrapper.findAll('tbody th').map(heading => heading.text());

function mountTable(props = {}) {
    const $router = { push: vi.fn() };
    const wrapper = mountWithPlugins(PlanningTable, {
        props: { items, year: 2026, ...props },
        global: { mocks: { $router } },
    });
    return { wrapper, $router };
}

// The days-until cell of a row with `days` to go, or with no action day
const daysUntil = days => mountTable({
    items: [{ ...items[0], plannedActionDay: days === undefined ? undefined : TODAY_NUMBER + days }],
}).wrapper.find('tbody td:nth-child(5)').findComponent(FrText);

describe('PlanningTable', () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: new Date('2026-03-06T09:00:00'), toFake: ['Date'] });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('heads the date column with the action', () => {
        expect(tableHeaders(mountTable().wrapper)).toEqual(['', 'Planting Name', 'Plant Name', 'Action Day', 'Days Until', '']);
        expect(tableHeaders(mountTable({ actionDayTitle: 'Sowing Day' }).wrapper)[3]).toBe('Sowing Day');
    });

    it("lists each planting, its action's date in the year, and the days until it", () => {
        const { wrapper } = mountTable();

        expect(tableRows(wrapper)).toEqual([
            ['', 'Early beans', 'Provider bush bean', 'Mar 1', '-5', ''],
            ['', 'Sungold', 'Sungold tomato', '—', '—', ''],
        ]);
    });

    it('counts the days in a leap year', () => {
        const { wrapper } = mountTable({ year: 2028 });

        expect(tableRows(wrapper)[0][3]).toBe('Feb 29');
    });

    // The service's daysUntilAction, -5, counts from today's number in 2026
    it('counts the days until from today, in another year', () => {
        const { wrapper } = mountTable({ year: 2027 });

        expect(tableRows(wrapper)[0].slice(3, 5)).toEqual(['Mar 1', '360']);
    });

    it.each([
        [undefined, 'grey'],
        [-5, 'danger'],
        [0, 'danger'],
        [7, 'warning'],
        [30, 'primary'],
        [31, 'success'],
    ])('colours %s days until as %s', (days, colour) => {
        expect(daysUntil(days).props('color')).toBe(colour);
    });

    // Sown on day 40, and due in the ground on day 90, March 31
    it('marks a planting due in the ground before the last frost, and says why', () => {
        const { wrapper } = mountTable({
            lastFrostDay: 110,
            items: [
                { ...items[0], plannedActionDay: 40, plantingDay: 90, frostRisk: true },
                { ...items[1], plannedActionDay: 90, plantingDay: 90, frostRisk: false },
            ],
        });

        const [atRisk, safe] = wrapper.findAll('tbody tr:has(td)');
        expect(atRisk.findAll('td')[3].text()).toBe('Feb 9');
        expect(atRisk.find('.mdi-snowflake-alert').attributes('aria-label')).toBe('Frost risk');
        expect(atRisk.findAll('td')[3].findComponent(FrTooltip).props('text'))
            .toBe('Due in the ground Mar 31, before the last frost on Apr 20');
        expect(safe.find('.mdi-snowflake-alert').exists()).toBe(false);
    });

    it("goes to a planting's details from its magnifier", async () => {
        const { wrapper, $router } = mountTable();

        await wrapper.find('button[aria-label="Open Sungold"]').trigger('click');

        expect($router.push).toHaveBeenCalledWith({ name: 'PlantingDetailsPage', params: { plantingId: 'planting-2' } });
    });

    it('ticks the plantings selected, and adds or takes out the one clicked', async () => {
        const { wrapper } = mountTable({ selectedIds: ['planting-1'] });
        const box = name => wrapper.find(`input[aria-label="Select ${name}"]`);
        expect([box('Early beans').element.checked, box('Sungold').element.checked]).toEqual([true, false]);

        await box('Sungold').setValue(true);
        expect(wrapper.emitted('update:selectedIds')[0]).toEqual([['planting-1', 'planting-2']]);

        await box('Early beans').setValue(false);
        expect(wrapper.emitted('update:selectedIds')[1]).toEqual([[]]);
        // one each, and one for each of their groups
        expect(wrapper.findAllComponents(FrCheckbox)).toHaveLength(4);
    });

    it('heads each group with when it is due, and how many', () => {
        const { wrapper } = mountTable({
            items: [items[0], { ...items[0], plantingId: 'planting-3' }, { ...items[0], plantingId: 'planting-4', plannedActionDay: 70 }, items[1]],
        });

        expect(headings(wrapper)).toEqual(['Overdue (2)', 'This week (1)', 'No date (1)']);
    });

    describe("a group's box", () => {
        const three = [items[0], { ...items[0], plantingId: 'planting-3', plantingName: 'Late beans' }, items[1]];
        const box = wrapper => wrapper.find('input[aria-label="Select all: Overdue"]');

        it('ticks the whole group, keeping what else is ticked', async () => {
            const { wrapper } = mountTable({ items: three, selectedIds: ['planting-2', 'planting-1'] });
            expect(box(wrapper).element.checked).toBe(false);
            expect(box(wrapper).element.indeterminate).toBe(true);

            await box(wrapper).setValue(true);

            expect(wrapper.emitted('update:selectedIds')).toEqual([[['planting-2', 'planting-1', 'planting-3']]]);
        });

        it('unticks the whole group, and nothing else', async () => {
            const { wrapper } = mountTable({ items: three, selectedIds: ['planting-1', 'planting-2', 'planting-3'] });
            expect(box(wrapper).element.checked).toBe(true);
            expect(box(wrapper).element.indeterminate).toBe(false);

            await box(wrapper).setValue(false);

            expect(wrapper.emitted('update:selectedIds')).toEqual([[['planting-2']]]);
        });
    });

    it('says which are seedlings and which are sown in place, when asked', () => {
        const { wrapper } = mountTable({
            showStage: true,
            items: [{ ...items[0], currentStatus: 'STARTED', numberSown: 12 }, { ...items[1], currentStatus: 'CREATED' }],
        });

        expect(tableHeaders(wrapper)).toEqual(['', 'Planting Name', 'Plant Name', 'Stage', 'Action Day', 'Days Until', '']);
        expect(tableRows(wrapper).map(cells => cells[3])).toEqual(['Started, 12 sown', 'Direct sow']);
    });

    // The common store's year, which PlanningPage passes, is a number
    it('takes the year as a number, without a warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        const { wrapper } = mountTable({ year: 2026 });

        expect(warn).not.toHaveBeenCalled();
        expect(tableRows(wrapper)[0][3]).toBe('Mar 1');
        warn.mockRestore();
    });
});

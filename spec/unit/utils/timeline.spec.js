import { timelineOf } from '@/utils/timeline';

// Days of 2026: 79 is March 20, 93 April 3, 105 April 15, 121 May 1, 135 May 15
const planting = (overrides = {}) => ({
    plantingId: 'planting-1', plantingName: 'Sungold', plantName: 'Tomato', currentStatus: 'CREATED', sowingDay: 93, plantingDay: 135, ...overrides,
});
const plan = (plantings, overrides = {}) => ({
    lastFrostDay: 105, targetPlantingDay: 135, toStart: { plantings }, toPlant: { plantings: [] }, ...overrides,
});
const timeline = (plantings, { year = 2026, ...overrides } = {}) => timelineOf(plan(plantings, overrides), plantings, year);
const monthsOf = shown => shown.months.map(({ label }) => label);
const linesOf = shown => shown.lines.map(({ name }) => name);

describe('timelineOf', () => {
    const on = today => vi.useFakeTimers({ now: new Date(`${today}T21:30:00`), toFake: ['Date'] });

    beforeEach(() => {
        on('2026-04-10');
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('covers whole months, from the first day shown to the last', () => {
        const shown = timeline([planting({ sowingDay: 79 })]);

        expect(monthsOf(shown)).toEqual(['Mar', 'Apr', 'May']);
        // March, April and May are 92 days
        expect(shown.months.map(({ at }) => at)).toEqual([0, 31 / 92 * 100, 61 / 92 * 100]);
    });

    it('draws a bar from the sowing day to the planting day', () => {
        const { rows: [row] } = timeline([planting()]);

        // from April 3, day 3 of April and May's 61, to May 15, day 45
        expect(row.isBar).toBe(true);
        expect(row.from).toBeCloseTo(2 / 61 * 100);
        expect(row.to).toBeCloseTo(44 / 61 * 100);
    });

    it.each([
        ['sown in place', { sowingDay: undefined }],
        ['started with no sow date on record', { sowingDay: undefined, currentStatus: 'STARTED' }],
        ['sown after its planting day', { sowingDay: 140, currentStatus: 'STARTED' }],
    ])('marks only the planting day of one %s', (_, overrides) => {
        const { rows: [row] } = timeline([planting(overrides)]);

        expect(row).toMatchObject({ isBar: false, from: row.to });
        expect(row.to).toBeCloseTo(44 / 61 * 100);
    });

    it.each([
        [{}, 'Sow Apr 3, plant May 15'],
        [{ sowingDay: undefined }, 'Sow in place May 15'],
        [{ currentStatus: 'STARTED', sowingDay: 79 }, 'Sown Mar 20, plant May 15'],
        [{ currentStatus: 'STARTED', sowingDay: undefined }, 'Started, plant May 15'],
    ])('says the days of %j', (overrides, says) => {
        expect(timeline([planting(overrides)]).rows[0].says).toBe(says);
    });

    it('lists the soonest to begin first', () => {
        const { rows } = timeline([
            planting({ plantingId: 'in place', sowingDay: undefined, plantingDay: 121 }),
            planting({ plantingId: 'later', sowingDay: 93 }),
            planting({ plantingId: 'sooner', sowingDay: 79 }),
            planting({ plantingId: 'as soon, planted before', sowingDay: 79, plantingDay: 121 }),
        ]);

        expect(rows.map(({ planting }) => planting.plantingId)).toEqual(['as soon, planted before', 'sooner', 'later', 'in place']);
    });

    it('draws today, the last frost and the planting day, soonest first', () => {
        const { lines } = timeline([planting()]);

        expect(lines.map(({ name, label }) => [name, label])).toEqual([
            ['today', 'Today'], ['last-frost', 'Last frost'], ['planting-day', 'Planting day'],
        ]);
        // a late evening is still that day: April 10
        expect(lines[0].at).toBeCloseTo(9 / 61 * 100);
        expect(lines[1].at).toBeCloseTo(14 / 61 * 100);
    });

    it('takes in today, in the plan\'s own year', () => {
        on('2026-02-20');
        const shown = timeline([planting()]);

        expect(monthsOf(shown)).toEqual(['Feb', 'Mar', 'Apr', 'May']);
        expect(linesOf(shown)).toContain('today');
    });

    it('leaves today out when it is far from another year\'s plan', () => {
        on('2025-09-01');
        const shown = timeline([planting()]);

        expect(monthsOf(shown)).toEqual(['Apr', 'May']);
        expect(linesOf(shown)).toEqual(['last-frost', 'planting-day']);
    });

    // day -30 is December 1, 2025
    it('names the years when a planting was sown in the one before', () => {
        const shown = timeline([planting({ currentStatus: 'STARTED', sowingDay: -30 })]);

        expect(monthsOf(shown)).toEqual(['Dec 2025', 'Jan 2026', 'Feb', 'Mar', 'Apr', 'May']);
        expect(shown.rows[0].from).toBe(0);
    });

    // a sow date typed with the wrong year would stretch it out of use
    it('goes no further back than the year before', () => {
        const shown = timeline([planting({ currentStatus: 'STARTED', sowingDay: -3000 })]);

        expect(monthsOf(shown)[0]).toBe('Jan 2025');
        expect(shown.rows[0].from).toBe(0);
        expect(shown.rows[0].says).toBe('Sown Oct 14, 2017, plant May 15');
    });

    it('counts the days in a leap year', () => {
        expect(timeline([planting()], { year: 2028 }).rows[0].says).toBe('Sow Apr 2, plant May 14');
    });
});

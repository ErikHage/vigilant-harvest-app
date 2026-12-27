import { daysUntilAction, groupByDue, isOverdue, stageOf } from '@/utils/planning';

// Today is March 6, 2026, day 65 of the year
const dueIn = days => ({ plantingId: `in ${days}`, plannedActionDay: days === null ? undefined : 65 + days });

describe('planning', () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: new Date('2026-03-06T09:00:00'), toFake: ['Date'] });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("counts the days until a planting's action, in the plan's year", () => {
        expect(daysUntilAction(dueIn(-5), 2026)).toBe(-5);
        expect(daysUntilAction(dueIn(0), 2027)).toBe(365);
        expect(daysUntilAction(dueIn(null), 2026)).toBeNull();
    });

    it('takes a planting due today as not overdue, nor one with no day', () => {
        expect([-1, 0, 1, null].map(days => isOverdue(dueIn(days), 2026))).toEqual([true, false, false, false]);
    });

    it.each([
        ['Overdue', [-40, -1]],
        ['This week', [0, 7]],
        ['Next 30 days', [8, 30]],
        ['Later', [31, 200]],
        ['No date', [null]],
    ])('files under %s what is due in %j days', (label, days) => {
        const items = days.map(dueIn);

        expect(groupByDue(items, 2026)).toEqual([{ label, items }]);
    });

    it('orders the groups by how soon, keeps the order within each, and leaves out the empty', () => {
        const groups = groupByDue([dueIn(null), dueIn(40), dueIn(-1), dueIn(50), dueIn(-9)], 2026);

        expect(groups.map(({ label, items }) => [label, items.map(item => item.plantingId)])).toEqual([
            ['Overdue', ['in -1', 'in -9']],
            ['Later', ['in 40', 'in 50']],
            ['No date', ['in null']],
        ]);
    });

    it.each([
        [{ currentStatus: 'STARTED', numberSown: 12 }, 'Started, 12 sown'],
        [{ currentStatus: 'STARTED', numberSown: 0 }, 'Started'],
        [{ currentStatus: 'STARTED', numberSown: null }, 'Started'],
        [{ currentStatus: 'CREATED' }, 'Direct sow'],
    ])('describes what is to be planted: %j', (item, stage) => {
        expect(stageOf(item)).toBe(stage);
    });
});

import {
    bulkActionDone, bulkActionsFor, isPlantingNumber, mayHaveSaved, needsNumber, takesNumbers,
} from '@/utils/bulk-actions';

const created = { plantingId: 'planting-1', currentStatus: 'CREATED' };
const started = { plantingId: 'planting-2', currentStatus: 'STARTED', numberSown: 6 };

const disabled = plantings => bulkActionsFor(plantings).filter(action => action.disabled).map(action => action.reason);

describe('bulk actions', () => {
    it('are Start, Plant, Reschedule, Retire and Comment', () => {
        expect(bulkActionsFor([created]).map(({ type, label }) => [type, label]))
            .toEqual([
                ['START', 'Start'], ['PLANT', 'Plant'], ['RESCHEDULE', 'Reschedule'], ['RETIRE', 'Retire'], ['COMMENT', 'Comment'],
            ]);
    });

    it('are offered only when every planting can take them, saying how many can\'t', () => {
        expect(disabled([created, created])).toEqual(["Retire: 2 of 2 haven't been started"]);
        expect(disabled([started, started])).toEqual(['Start: 2 of 2 have already been started']);
        expect(disabled([created, started, started])).toEqual([
            'Start: 2 of 3 have already been started',
            "Retire: 1 of 3 hasn't been started",
        ]);
    });

    it('take no planting that is past the plan', () => {
        expect(bulkActionsFor([{ currentStatus: 'RETIRED' }]).every(action => action.disabled)).toBe(true);
    });

    it('take a number for each planting to start or plant', () => {
        expect(['START', 'PLANT', 'RESCHEDULE', 'RETIRE', 'COMMENT'].map(takesNumbers)).toEqual([true, true, false, false, false]);
    });

    it.each([
        ['START', created, true],
        ['PLANT', created, true],
        ['PLANT', started, false],
        // the start dialog opens on 0, so a recorded 0 may be nobody's count
        ['PLANT', { ...started, numberSown: 0 }, true],
        ['RETIRE', started, false],
        ['COMMENT', created, false],
    ])('%s of %o asks for its number: %s', (type, planting, asks) => {
        expect(needsNumber(type, planting)).toBe(asks);
    });

    it.each([[1, true], [12, true], [0, false], [-1, false], [1.5, false], ['', false], [null, false], [undefined, false]])(
        'a planting number of %j: %s', (value, ok) => {
            expect(isPlantingNumber(value)).toBe(ok);
        });

    it('say what was done', () => {
        expect(bulkActionDone('START', 3)).toBe('3 plantings started');
        expect(bulkActionDone('PLANT', 1)).toBe('1 planting planted');
        expect(bulkActionDone('RETIRE', 2)).toBe('2 plantings retired');
        expect(bulkActionDone('COMMENT', 2)).toBe('2 plantings commented on');
        expect(bulkActionDone('RESCHEDULE', 2)).toBe('2 plantings rescheduled');
    });

    it.each([[null, true], [502, true], [504, true], [400, false], [500, false], [503, false]])(
        'may have been saved after a failure with status %s: %s', (status, maybe) => {
            expect(mayHaveSaved({ status })).toBe(maybe);
        });
});

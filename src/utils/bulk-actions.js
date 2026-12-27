import plantingUtils from '@/utils/plantings';
import { isWholeNumber } from '@/utils/form-rules';

const { plantingActions, plantingStatuses } = plantingUtils;
const { created, started } = plantingStatuses;

/**
 * The actions taken on several plantings at once, and the statuses each is
 * taken from, as the service allows them. Split needs names of its own for
 * each planting, and Delete can't be undone, so neither is one. `others` says
 * what is wrong with one planting, or with several, of another status.
 *
 * The plan lists only plantings created or started.
 */
const bulkActions = [
    {
        type: plantingActions.start,
        label: 'Start',
        from: [created],
        others: ['has already been started', 'have already been started'],
        done: 'started',
    },
    { type: plantingActions.plant, label: 'Plant', from: [created, started], done: 'planted' },
    { type: plantingActions.reschedule, label: 'Reschedule', from: [created, started], done: 'rescheduled' },
    {
        type: plantingActions.retire,
        label: 'Retire',
        from: [started],
        others: ["hasn't been started", "haven't been started"],
        done: 'retired',
    },
    { type: plantingActions.comment, label: 'Comment', from: [created, started], done: 'commented on' },
];

const bulkAction = type => bulkActions.find(action => action.type === type);

/**
 * Each action, for these plantings: `disabled` when any of them can't take
 * it, and then `reason` says how many, and why.
 */
export function bulkActionsFor(plantings) {
    return bulkActions.map(({ type, label, from, others = ["can't take it", "can't take it"] }) => {
        const count = plantings.filter(planting => !from.includes(planting.currentStatus)).length;
        return {
            type,
            label,
            disabled: count > 0,
            reason: count > 0 ? `${label}: ${count} of ${plantings.length} ${others[count === 1 ? 0 : 1]}` : null,
        };
    });
}

/** Whether the action records a number for each planting: the seeds sown, or the plants planted out. */
export function takesNumbers(type) {
    return type === plantingActions.start || type === plantingActions.plant;
}

/** A number a planting can be started or planted with: 0 is none, as the service has it. */
export function isPlantingNumber(value) {
    return isWholeNumber(value, 1);
}

/**
 * Whether the planting's number has to be asked for. Start always asks. Plant
 * takes all that were sown, so it asks only when none is recorded.
 */
export function needsNumber(type, planting) {
    return type === plantingActions.start
        || (type === plantingActions.plant && !isPlantingNumber(planting.numberSown));
}

// The service takes a shift of up to a year
const MAX_SHIFT_WEEKS = 52;

/** Weeks a planting can be moved by, earlier or later. */
export function isShiftWeeks(value) {
    return isWholeNumber(value, 1) && Number(value) <= MAX_SHIFT_WEEKS;
}

/** What was done, for the toast: "3 plantings started". */
export function bulkActionDone(type, count) {
    return `${count} ${count === 1 ? 'planting' : 'plantings'} ${bulkAction(type).done}`;
}

// No answer, or a proxy's in the service's place: the service may have saved it
const noAnswerStatuses = [null, undefined, 502, 504];

/**
 * Whether a failed save may have been saved all the same. The service saves a
 * bulk action whole or not at all, so its own refusal means nothing was.
 */
export function mayHaveSaved(err) {
    return noAnswerStatuses.includes(err?.status);
}

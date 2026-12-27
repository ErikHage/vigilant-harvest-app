import plantingUtils from '@/utils/plantings';
import { dayOfYearIn, daysFromToday } from '@/utils/dates';

const { plantingStatuses } = plantingUtils;

// When an action is due, soonest first, each up to so many days away. The
// days match the colours of the plan's Days Until
const DUE_GROUPS = [
    { label: 'Overdue', upTo: -1 },
    { label: 'This week', upTo: 7 },
    { label: 'Next 30 days', upTo: 30 },
    { label: 'Later', upTo: Infinity },
];
const NO_DATE = 'No date';

/**
 * Days from the user's today to a planned action, in the plan's `year`; null
 * with no day. The service's daysUntilAction counts from today's number in its
 * own year, so it's wrong when that isn't this one.
 */
export function daysUntilAction(item, year) {
    return item.plannedActionDay ? daysFromToday(dayOfYearIn(year, item.plannedActionDay)) : null;
}

export function isOverdue(item, year) {
    const days = daysUntilAction(item, year);
    return days !== null && days < 0;
}

function dueLabel(item, year) {
    const days = daysUntilAction(item, year);
    return days === null ? NO_DATE : DUE_GROUPS.find(({ upTo }) => days <= upTo).label;
}

/** The plantings by when they're due, `{ label, items }`, without the empty groups. */
export function groupByDue(items, year) {
    return [...DUE_GROUPS.map(({ label }) => label), NO_DATE]
        .map(label => ({ label, items: items.filter(item => dueLabel(item, year) === label) }))
        .filter(group => group.items.length > 0);
}

/** What there is to plant: seedlings, with how many were sown, or seeds that go straight in the ground. */
export function stageOf({ currentStatus, numberSown }) {
    if (currentStatus !== plantingStatuses.started) {
        return 'Direct sow';
    }
    return numberSown ? `Started, ${numberSown} sown` : 'Started';
}

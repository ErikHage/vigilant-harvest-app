import dayjs from 'dayjs';
import plantingUtils from '@/utils/plantings';
import { dayOfYearIn } from '@/utils/dates';

const { plantingStatuses } = plantingUtils;

// A day's number in the plan's `year`: 1 is January 1, and below 1 the year before
const numberIn = (year, day) => dayjs(day).startOf('day').diff(dayOfYearIn(year, 1), 'day') + 1;

/**
 * The plan's season, for a chart of it: its `months`, its `lines` (today, the
 * last frost and the planting day, soonest first), and a row for each
 * planting, the soonest to begin first. Each place along it, `at`, `from` or
 * `to`, is a percentage of its width.
 *
 * It covers whole months, and no more than the year before the plan's: a sow
 * date typed with the wrong year would stretch it out of use.
 */
export function timelineOf(plan, plantings, year) {
    const today = numberIn(year, dayjs());
    const days = [
        plan.lastFrostDay, plan.targetPlantingDay,
        ...plantings.flatMap(({ sowingDay, plantingDay }) => [sowingDay, plantingDay]),
        ...(dayjs().year() === year ? [today] : []),
    ].filter(day => day != null);
    const earliest = numberIn(year, dayjs(dayOfYearIn(year, 1)).subtract(1, 'year'));
    const start = dayOfYearIn(year, Math.max(Math.min(...days), earliest)).startOf('month');
    const end = dayOfYearIn(year, Math.max(...days)).startOf('month').add(1, 'month');
    const first = numberIn(year, start);
    const length = numberIn(year, end) - first;
    const placeOf = day => Math.max(0, (day - first) / length * 100);

    return {
        months: monthsFrom(start, end).map((month, index) => ({
            label: month.format(start.year() < year && (index === 0 || month.month() === 0) ? 'MMM YYYY' : 'MMM'),
            at: placeOf(numberIn(year, month)),
        })),
        lines: [
            { name: 'today', label: 'Today', day: today },
            { name: 'last-frost', label: 'Last frost', day: plan.lastFrostDay },
            { name: 'planting-day', label: 'Planting day', day: plan.targetPlantingDay },
        ]
            .filter(({ day }) => day != null && day >= first && day < first + length)
            .sort((a, b) => a.day - b.day)
            .map(({ name, label, day }) => ({ name, label, at: placeOf(day) })),
        rows: [...plantings]
            .sort((a, b) => beginning(a) - beginning(b) || a.plantingDay - b.plantingDay)
            .map(planting => {
                // sown after its planting day, there's no time between to show
                const isBar = planting.sowingDay != null && planting.sowingDay < planting.plantingDay;
                const to = placeOf(planting.plantingDay);
                return { planting, isBar, from: isBar ? placeOf(planting.sowingDay) : to, to, says: daysOf(planting, year) };
            }),
    };
}

const beginning = ({ sowingDay, plantingDay }) => sowingDay ?? plantingDay;

function monthsFrom(start, end) {
    return Array.from({ length: end.diff(start, 'month') }, (_, count) => start.add(count, 'month'));
}

function daysOf({ currentStatus, sowingDay, plantingDay }, year) {
    const shown = day => dayOfYearIn(year, day).format(day < 1 ? 'MMM D, YYYY' : 'MMM D');
    const isStarted = currentStatus === plantingStatuses.started;

    if (sowingDay == null) {
        return isStarted ? `Started, plant ${shown(plantingDay)}` : `Sow in place ${shown(plantingDay)}`;
    }
    return `${isStarted ? 'Sown' : 'Sow'} ${shown(sowingDay)}, plant ${shown(plantingDay)}`;
}

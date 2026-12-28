import {
    expectChecked, expectCount, expectDisabled, expectEnabled, expectHidden, expectText, expectValue, expectVisible,
} from './assertions';
import { createThroughDialog } from './add-planting-dialog';
import { pickDay } from './date-field';
import { daysAfter, daysBetween, dayOfShown, monthAndDay, shownInDateField, todayInNewYork } from './days';
import { messageSays } from './messages';
import { createRoutedPageDriver } from './routed-page-driver';
import { chooseOption } from './select';

// The page counts from the browser's today, in New York
const BULK_ACTIONS = ['Start', 'Plant', 'Reschedule', 'Retire', 'Comment'];
const DONE = { Start: 'started', Plant: 'planted', Reschedule: 'rescheduled', Retire: 'retired', Comment: 'commented on' };

const daysUntil = day => daysBetween(todayInNewYork(), day);

/**
 * The planning page, for the chosen year: today, its planting day and the
 * days until it, and a tab each for the plantings to start and to plant out.
 */
export function createPlanningPageDriver(page) {
    const main = page.getByRole('main');
    const chips = main.locator('.fr-chip');
    // the plantings' rows: a group's heading row has no cells
    const rows = main.getByRole('tabpanel').locator('tbody tr:has(td)');
    const groupHeadings = main.getByRole('tabpanel').locator('tbody th');
    const search = main.getByRole('textbox', { name: 'Search...' });

    const checkbox = name => main.getByRole('checkbox', { name: `Select ${name}`, exact: true });
    const dialog = page.getByRole('dialog');
    const button = name => dialog.getByRole('button', { name, exact: true });
    const numberOf = (title, name) => dialog.getByRole('spinbutton', { name: `${title}: ${name}`, exact: true });
    const dayIn = async label => dayOfShown(await dialog.getByRole('textbox', { name: label, exact: true }).inputValue());
    const titled = ({ action, plantings }) =>
        `${action} ${plantings.length === 1 ? '1 planting' : `${plantings.length} plantings`}?`;

    const frostRiskOf = name => rows.filter({ hasText: name }).getByRole('img', { name: 'Frost risk', exact: true });

    const timelineRows = main.locator('.timeline-planting');
    const drawn = name => timelineRows.filter({ hasText: name }).locator('.timeline-bar, .timeline-mark');

    async function showTab(tab) {
        await main.getByRole('tab', { name: tab }).click();
    }

    async function countsSelected(count, of, what) {
        await expectVisible(main.getByText(`${count} of ${of} selected`, { exact: true }), what);
    }

    async function review() {
        await button('Next').click();
        await expectVisible(button('Confirm'), 'going on to the review');
    }

    async function listsIn(tab, plantings, actionDayOf, stageOf = () => []) {
        await main.getByRole('tab', { name: tab }).click();
        await expectText(rows, plantings.map(({ name }) => new RegExp(name)), `the plantings ${tab}`);
        for (const [index, planting] of plantings.entries()) {
            await rowShows(rows.nth(index), tab, planting, actionDayOf(planting), stageOf(planting));
        }
    }

    async function rowShows(row, tab, { name, plantName }, day, stage) {
        // the first cell is the checkbox
        await expectText(row.locator('td'),
            ['', name, plantName, ...stage, monthAndDay(day), String(daysUntil(day)), ''], `${name}, ${tab}`);
    }

    const sowingDay = ({ targetPlantingDate, leadTimeWeeks }) => daysAfter(targetPlantingDate, -7 * leadTimeWeeks);
    const startedStage = ({ numberSown }) => [`Started, ${numberSown} sown`];

    return {
        ...createRoutedPageDriver(page, {
            name: 'the planning page',
            path: 'dashboard/planning',
            marker: main => main.getByRole('heading', { level: 1, name: /^Planting Plan - \d+$/ }),
        }),

        /**
         * The title names the year, and the chips show its last frost, its
         * target planting day, and the days from today until then. The test's years are ahead,
         * so this never sees a day past, which once counted below zero (B31).
         */
        async showsPlantingDay({ plantingYear, lastFrostDate, targetPlantingDate }) {
            const what = `the plan for ${plantingYear}`;

            await expectText(main.getByRole('heading', { level: 1 }), `Planting Plan - ${plantingYear}`, what);
            await expectText(chips.nth(1), `Last frost: ${monthAndDay(lastFrostDate)}`, what);
            await expectText(chips.nth(2), `Planting Day: ${monthAndDay(targetPlantingDate)}`, what);
            await expectText(chips.nth(3), `${daysUntil(targetPlantingDate)} days until planting!`, what);
        },

        /** Today shows today's date, whatever the planting year. */
        async showsToday({ plantingYear }) {
            await expectText(chips.nth(0), `Today: ${monthAndDay(todayInNewYork())}`, `the plan for ${plantingYear}`);
        },

        /**
         * To Start lists these plantings, in order: each sown its lead time
         * before its target planting date, as the world has them.
         */
        async listsToStart(plantings) {
            await listsIn('To Start', plantings, sowingDay);
        },

        /** To Plant lists these started plantings, in order: each with how many were sown, planted out on its target planting date. */
        async listsToPlant(plantings) {
            await listsIn('To Plant', plantings, ({ targetPlantingDate }) => targetPlantingDate, startedStage);
        },

        /** To Start lists this planting, in any place. */
        async plansToStart(planting) {
            await showTab('To Start');
            await rowShows(rows.filter({ hasText: planting.name }), 'To Start', planting, sowingDay(planting), []);
        },

        /** To Plant lists this started planting, in any place. */
        async plansToPlant(planting) {
            await showTab('To Plant');
            await rowShows(rows.filter({ hasText: planting.name }), 'To Plant', planting, planting.targetPlantingDate, startedStage(planting));
        },

        /** On `tab`, the planting is marked at risk of frost, and says when it's due and when the last frost is. */
        async warnsOfFrost(tab, { name, targetPlantingDate }, { lastFrostDate }) {
            const what = `the frost risk of ${name}, ${tab}`;

            await showTab(tab);
            await frostRiskOf(name).hover();
            await expectVisible(page.getByText(
                `Due in the ground ${monthAndDay(targetPlantingDate)}, before the last frost on ${monthAndDay(lastFrostDate)}`,
                { exact: true }), what);
        },

        /** On `tab`, the planting is listed, and isn't marked at risk of frost. */
        async warnsOfNoFrost(tab, { name }) {
            const what = `no frost risk for ${name}, ${tab}`;

            await showTab(tab);
            await expectVisible(checkbox(name), what);
            await expectHidden(frostRiskOf(name), what);
        },

        /**
         * The timeline lists these plantings, in order, and each one's
         * tooltip has its days. The test's years are far ahead, so it has a
         * line for the last frost and the planting day, but none for today.
         */
        async timelineShows(plantings) {
            const what = 'the timeline';

            await showTab('Timeline');
            await expectText(timelineRows, plantings.map(({ name }) => new RegExp(name)), what);
            await expectText(main.locator('.timeline-line-label'), ['Last frost', 'Planting day'], what);
            for (const { name, status, leadTimeWeeks, sowDate, targetPlantingDate } of plantings) {
                const planted = monthAndDay(targetPlantingDate);
                const sown = {
                    STARTED: () => `Sown ${monthAndDay(sowDate)}, plant ${planted}`,
                    CREATED: () => (leadTimeWeeks
                        ? `Sow ${monthAndDay(sowingDay({ targetPlantingDate, leadTimeWeeks }))}, plant ${planted}`
                        : `Sow in place ${planted}`),
                }[status]();
                await drawn(name).hover();
                await expectVisible(page.getByText(sown, { exact: true }), `${name}, on the timeline`);
            }
        },

        async findsOnTimeline({ name }) {
            await showTab('Timeline');
            await search.fill(name);
            await expectText(timelineRows, [new RegExp(name)], `searching the timeline for ${name}`);
        },

        async openPlantingFromTimeline({ name }) {
            await showTab('Timeline');
            await drawn(name).click();
        },

        /** On `tab`, whose label counts them, all of these plantings are due later: the test's years are far ahead. */
        async listsAsLater(tab, plantings) {
            const what = `the plantings ${tab}, by when they're due`;

            await expectVisible(main.getByRole('tab', { name: `${tab} (${plantings.length})`, exact: true }), what);
            await showTab(tab);
            await expectText(groupHeadings, [`Later (${plantings.length})`], what);
        },

        /** On `tab`, ticks these plantings, all that are due later, by their group's box. */
        async selectLater(tab, plantings) {
            const what = `ticking those due later, ${tab}`;

            await showTab(tab);
            await main.getByRole('checkbox', { name: 'Select all: Later', exact: true }).check();
            for (const { name } of plantings) {
                await expectChecked(checkbox(name), true, what);
            }
            await countsSelected(plantings.length, plantings.length, what);
        },

        /** On `tab`, searching for the planting's name lists it alone. */
        async findsPlanting(tab, { name }) {
            await showTab(tab);
            await search.fill(name);
            await expectText(rows, [new RegExp(name)], `searching the plan for ${name}`);
        },

        /** On `tab`, searching for `text`, which nothing matches, says so. */
        async findsNothingFor(tab, text) {
            await showTab(tab);
            await search.fill(text);
            await expectVisible(main.getByText(`No plantings match "${text}".`, { exact: true }), `searching the plan for ${text}`);
        },

        /** Adds a planting through the Add Planting dialog. */
        async addPlanting(planting) {
            await main.getByRole('button', { name: 'Add planting', exact: true }).click();
            await createThroughDialog(page, planting);
        },

        /** Opens the planting from its row in the tab shown. */
        async openPlanting({ name }) {
            await rows.filter({ hasText: name }).getByRole('button', { name: `Open ${name}`, exact: true }).click();
        },

        /** On `tab`, ticks each planting, and the count keeps up. */
        async select(tab, plantings) {
            await showTab(tab);
            for (const { name } of plantings) {
                await checkbox(name).check();
                await expectChecked(checkbox(name), true, `ticking ${name}`);
            }
            await expectVisible(main.getByText(new RegExp(`^\\s*${plantings.length} of \\d+ selected\\s*$`)), `ticking them, ${tab}`);
        },

        /** On `tab`, ticks these plantings, all it lists, with Select all. */
        async selectAll(tab, plantings) {
            const what = `Select all, ${tab}`;

            await showTab(tab);
            await main.getByRole('button', { name: 'Select all', exact: true }).click();
            for (const { name } of plantings) {
                await expectChecked(checkbox(name), true, what);
            }
            await countsSelected(plantings.length, plantings.length, what);
        },

        /** On `tab`, which lists these plantings and no others, none is ticked, and no count shows. */
        async selectsNone(tab, plantings) {
            const what = `nothing ticked, ${tab}`;

            await showTab(tab);
            await expectCount(rows, plantings.length, what);
            await expectHidden(main.getByText(/\d+ of \d+ selected/), what);
            for (const { name } of plantings) {
                await expectChecked(checkbox(name), false, what);
            }
            await expectDisabled(main.getByRole('button', { name: 'Bulk action', exact: true }), what);
        },

        async openBulkAction() {
            await main.getByRole('button', { name: 'Bulk action', exact: true }).click();
            await expectVisible(dialog.getByText('Bulk Action', { exact: true }), 'opening the bulk action dialog');
        },

        /** Offers the actions named, and disables the rest, each with its reason. */
        async offersBulkActions(names) {
            const what = 'the bulk actions offered';

            for (const name of BULK_ACTIONS) {
                if (names.includes(name)) {
                    await expectEnabled(button(name), what);
                } else {
                    await expectDisabled(button(name), what);
                    await expectVisible(dialog.getByText(new RegExp(`^${name}: \\d+ of \\d+ `)), what);
                }
            }
        },

        /** Types each planting's `number` sown, and returns the day shown. */
        async enterStart(plantings) {
            await button('Start').click();
            for (const { name, number } of plantings) {
                await numberOf('Number Sown', name).fill(String(number));
            }
            const day = await dayIn('Date sown');
            await review();
            return day;
        },

        /** Chooses the plot, types a `number` for each planting given, and returns the day shown. */
        async enterPlant(plotName, plantings) {
            await button('Plant').click();
            await chooseOption(page, dialog.getByRole('combobox', { name: 'Select Plot' }), plotName);
            for (const { name, number } of plantings) {
                await numberOf('Number Planted', name).fill(String(number));
            }
            const day = await dayIn('Date planted');
            await review();
            return day;
        },

        /** Picks `day`, YYYY-MM-DD, as the day they're all planted. */
        async enterRescheduleTo(day) {
            await button('Reschedule').click();
            await pickDay(page, dialog.getByRole('textbox', { name: 'New planting day', exact: true }), day, 'rescheduling to a day');
            await review();
        },

        /** Moves each by a number of weeks, `Later` or `Earlier`. */
        async enterShift(weeks, direction) {
            await button('Reschedule').click();
            await button('By weeks').click();
            await dialog.getByRole('spinbutton', { name: 'Weeks', exact: true }).fill(String(weeks));
            await button(direction).click();
            await review();
        },

        async enterRetire() {
            await button('Retire').click();
            await review();
        },

        async enterComment(text) {
            await button('Comment').click();
            await dialog.getByRole('textbox', { name: 'Comment', exact: true }).fill(text);
            await review();
        },

        /** The review names the action and its data, and lists each planting, with its number, or its new day, if it takes one. */
        async reviewShows({ action, plantings, comment, move }) {
            const what = `the review of a bulk ${action}`;
            const [{ plotName, sowDate, transplantDate }] = plantings;
            const data = {
                Start: () => [shownInDateField(sowDate)],
                Plant: () => [plotName, shownInDateField(transplantDate)],
                Reschedule: () => [move.day ? shownInDateField(move.day) : `${move.weeks} weeks ${move.direction.toLowerCase()}`],
                Retire: () => [],
                Comment: () => [comment],
            }[action]();
            const isShift = action === 'Reschedule' && !move.day;
            const numbers = { Start: 'numberSown', Plant: 'numberTransplanted' }[action];

            await expectVisible(dialog.getByText(titled({ action, plantings }), { exact: true }), what);
            await expectText(dialog.locator('dd'), data, what);
            for (const planting of plantings) {
                await expectText(dialog.locator('tbody tr').filter({ hasText: planting.name }).locator('td'),
                    [
                        planting.name, planting.plantName,
                        ...(numbers ? [String(planting[numbers])] : []),
                        ...(isShift ? [shownInDateField(planting.targetPlantingDate)] : []),
                    ], what);
            }
        },

        async backKeepsNumbersSown(plantings) {
            await button('Back').click();
            for (const { name, numberSown } of plantings) {
                await expectValue(numberOf('Number Sown', name), String(numberSown), 'going back from the review');
            }
        },

        review,

        async confirmBulkAction({ action, plantings }) {
            const what = `confirming a bulk ${action}`;

            await button('Confirm').click();
            await expectHidden(dialog, what);
            await messageSays(page, `${plantings.length} ${plantings.length === 1 ? 'planting' : 'plantings'} ${DONE[action]}`, what);
        },

        async bulkActionIsRefusedFor({ action, plantings }, { name, status }) {
            const what = `confirming a bulk ${action} that ${name}, ${status}, can't take`;
            const refusal = dialog.locator('.fr-alert');

            await button('Confirm').click();
            await expectText(refusal, /^\s*Nothing was saved\. /, what);
            await expectText(refusal, new RegExp(`"${name}" is ${status}`), what);
            await expectVisible(dialog.getByText(titled({ action, plantings }), { exact: true }), what);
        },

        /** Confirming is refused, as the planting named would be due outside its year. */
        async rescheduleIsRefusedFor({ plantings }, { name, plantingYear }) {
            const what = `confirming a reschedule that takes ${name} out of ${plantingYear}`;
            const refusal = dialog.locator('.fr-alert');

            await button('Confirm').click();
            await expectText(refusal, /^\s*Nothing was saved\. /, what);
            await expectText(refusal, new RegExp(`"${name}" would be due on [\\d-]+, outside its year, ${plantingYear}`), what);
            await expectVisible(dialog.getByText(titled({ action: 'Reschedule', plantings }), { exact: true }), what);
        },

        async cancelBulkAction() {
            await button('Cancel').click();
            await expectHidden(dialog, 'cancelling the bulk action');
        },
    };
}

import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import { actions, count, dayInYear, direction, frostRisk, numbered, planTab, plant, planting, plantings, plot, year } from '../params';
import { routedPageSteps, shellComponents } from './routed-page';

/**
 * The planning page, for the chosen year, in words. It counts its days from
 * the browser's today.
 */
export function createPlanningPage(world, driver) {
    return {
        ...shellComponents(world),
        ...routedPageSteps(driver),

        /** The plan is the `year`'s, with its last frost, its planting day, and the days until it. */
        async checkShowsPlantingDay(...args) {
            const params = parseDslArgs(args, { year: year() });

            await driver.showsPlantingDay(world.plantingYearNamed(params.year));
        },

        /** Today is today, in the `year`'s plan. */
        async checkShowsToday(...args) {
            const params = parseDslArgs(args, { year: year() });

            await driver.showsToday(world.plantingYearNamed(params.year));
        },

        /**
         * To Start lists the `planting`s, by alias, comma-separated, in order,
         * each with its sowing day and the days until it.
         */
        async checkListsToStart(...args) {
            const params = parseDslArgs(args, { planting: plantings() });

            await driver.listsToStart(params.planting.map(alias => world.plantingNamed(alias)));
        },

        /**
         * To Plant lists the `planting`s, by alias, comma-separated, in order,
         * each with its planting day and the days until it.
         */
        async checkListsToPlant(...args) {
            const params = parseDslArgs(args, { planting: plantings() });

            await driver.listsToPlant(params.planting.map(alias => world.plantingNamed(alias)));
        },

        /** To Start lists the `planting`, among any others, with its sowing day and the days until it. */
        async checkPlansToStart(...args) {
            const params = parseDslArgs(args, { planting: planting() });

            await driver.plansToStart(world.plantingNamed(params.planting));
        },

        /** To Plant lists the `planting`, among any others, with its planting day and the days until it. */
        async checkPlansToPlant(...args) {
            const params = parseDslArgs(args, { planting: planting() });

            await driver.plansToPlant(world.plantingNamed(params.planting));
        },

        /** On `tab`, whether the `planting` is marked as due in the ground before its year's last frost. */
        async checkFrostRisk(...args) {
            const params = parseDslArgs(args, {
                tab: planTab(), planting: planting(), expect: frostRisk(),
            });

            const listed = world.plantingNamed(params.planting);
            if (params.expect === 'at risk') {
                await driver.warnsOfFrost(params.tab, listed, world.yearOfPlanting(params.planting));
            } else {
                await driver.warnsOfNoFrost(params.tab, listed);
            }
        },

        /**
         * The timeline lists the `planting`s, by alias, comma-separated, the
         * soonest to begin first, each with the days it's sown and planted.
         */
        async checkTimelineShows(...args) {
            const params = parseDslArgs(args, { planting: plantings() });

            await driver.timelineShows(params.planting.map(alias => world.plantingNamed(alias)));
        },

        /** On the timeline, searching for the `planting`'s name lists it alone. */
        async checkSearchFindsOnTimeline(...args) {
            const params = parseDslArgs(args, { planting: planting() });

            await driver.findsOnTimeline(world.plantingNamed(params.planting));
        },

        /** Opens the `planting` from its bar on the timeline. */
        async openPlantingFromTimeline(...args) {
            const params = parseDslArgs(args, { planting: planting() });

            await driver.openPlantingFromTimeline(world.plantingNamed(params.planting));
        },

        /** `tab` counts the `planting`s, by alias, comma-separated, and lists them all as due later. */
        async checkListsAsLater(...args) {
            const params = parseDslArgs(args, { tab: planTab(), planting: plantings() });

            await driver.listsAsLater(params.tab, params.planting.map(alias => world.plantingNamed(alias)));
        },

        /** On `tab`, ticks all that are due later with one box: the `planting`s, by alias, comma-separated. */
        async selectLaterPlantings(...args) {
            const params = parseDslArgs(args, { tab: planTab(), planting: plantings() });

            world.selectForBulkAction(params.planting);
            await driver.selectLater(params.tab, params.planting.map(alias => world.plantingNamed(alias)));
        },

        /** On `tab`, searching for the `planting`'s name lists it alone. */
        async checkSearchFinds(...args) {
            const params = parseDslArgs(args, { tab: planTab(), planting: planting() });

            await driver.findsPlanting(params.tab, world.plantingNamed(params.planting));
        },

        /** On `tab`, searching for the name of a `planting` that isn't listed there says nothing matches. */
        async checkSearchFindsNothing(...args) {
            const params = parseDslArgs(args, { tab: planTab(), planting: planting() });

            await driver.findsNothingFor(params.tab, world.plantingNamed(params.planting).name);
        },

        /** Adds a new `planting` of the `plant` the test named, through the dialog, to the `year` chosen. */
        async addPlanting(...args) {
            const params = parseDslArgs(args, { planting: planting(), plant: plant(), year: year() });

            await driver.addPlanting(world.newPlantingFromDialog(params.planting, params.plant, params.year));
        },

        /** Opens the `planting` from its row in the tab shown. */
        async openPlanting(...args) {
            const params = parseDslArgs(args, { planting: planting() });

            await driver.openPlanting(world.plantingNamed(params.planting));
        },

        /** On `tab`, ticks the `planting`s, by alias, comma-separated, for a bulk action. */
        async selectPlantings(...args) {
            const params = parseDslArgs(args, { tab: planTab(), planting: plantings() });

            world.selectForBulkAction(params.planting);
            await driver.select(params.tab, params.planting.map(alias => world.plantingNamed(alias)));
        },

        /** On `tab`, ticks all it lists with one button: the `planting`s, by alias, comma-separated. */
        async selectAllPlantings(...args) {
            const params = parseDslArgs(args, { tab: planTab(), planting: plantings() });

            world.selectForBulkAction(params.planting);
            await driver.selectAll(params.tab, params.planting.map(alias => world.plantingNamed(alias)));
        },

        /** None of the `planting`s, listed on `tab`, is ticked. */
        async checkNoneSelected(...args) {
            const params = parseDslArgs(args, { tab: planTab(), planting: plantings() });

            await driver.selectsNone(params.tab, params.planting.map(alias => world.plantingNamed(alias)));
        },

        /** Opens the bulk action dialog for the plantings ticked. No parameters. */
        async openBulkAction(...args) {
            parseDslArgs(args, {});

            await driver.openBulkAction();
        },

        /** The bulk action dialog offers these `actions`, comma-separated, and withholds the rest. */
        async checkBulkActionOffers(...args) {
            const params = parseDslArgs(args, { actions: actions() });

            await driver.offersBulkActions(params.actions);
        },

        /** Enters a Start, with the `number` sown of each `planting`, on the day shown, and goes on to the review. */
        async enterStart(...args) {
            const params = parseDslArgs(args, { plantings: numbered().atLeastOne() });

            const numbers = params.plantings.map(({ planting: alias, number }) => ({ ...world.plantingNamed(alias), alias, number }));
            const sowDate = await driver.enterStart(numbers);
            world.planBulkAction({
                action: 'Start',
                changes: Object.fromEntries(numbers.map(({ alias, number }) =>
                    [alias, { status: 'STARTED', numberSown: number, sowDate }])),
            });
        },

        /**
         * Enters a Plant in the `plot` the test named, on the day shown, and
         * goes on to the review. A `planting` with none sown on record takes a
         * `number`; the rest are planted whole, as many as were sown.
         */
        async enterPlant(...args) {
            const params = parseDslArgs(args, { plot: plot(), plantings: numbered() });

            const { friendlyName } = world.plotNamed(params.plot);
            const numbers = params.plantings.map(({ planting: alias, number }) => ({ ...world.plantingNamed(alias), alias, number }));
            const transplantDate = await driver.enterPlant(friendlyName, numbers);
            const typed = Object.fromEntries(numbers.map(({ alias, number }) => [alias, number]));
            world.planBulkAction({
                action: 'Plant',
                changes: Object.fromEntries(world.selectedForBulkAction().map(alias => [alias, {
                    status: 'PLANTED',
                    plotName: friendlyName,
                    transplantDate,
                    numberTransplanted: typed[alias] ?? world.plantingNamed(alias).numberSown,
                }])),
            });
        },

        /** Enters a Reschedule to `day`, MM-DD in the plan's year, in its planting day's month, and goes on to the review. */
        async enterRescheduleTo(...args) {
            const params = parseDslArgs(args, { day: dayInYear() });

            const [{ plantingYear }] = world.selectedForBulkAction().map(alias => world.plantingNamed(alias));
            const day = `${plantingYear}-${params.day}`;
            world.planReschedule({ day });
            await driver.enterRescheduleTo(day);
        },

        /** Enters a Reschedule by `weeks`, 2 or more, `Later` or `Earlier`, and goes on to the review. */
        async enterShift(...args) {
            const params = parseDslArgs(args, { weeks: count(), direction: direction() });

            world.planReschedule(params);
            await driver.enterShift(params.weeks, params.direction);
        },

        /** As checkBulkActionIsRefusedFor, for a `planting` that would leave its year. */
        async checkRescheduleIsRefusedFor(...args) {
            const params = parseDslArgs(args, { planting: planting() });

            await driver.rescheduleIsRefusedFor(world.plannedBulkAction(), world.plantingNamed(params.planting));
        },

        /** Enters a Retire, with no comment, and goes on to the review. No parameters. */
        async enterRetire(...args) {
            parseDslArgs(args, {});

            await driver.enterRetire();
            world.planBulkAction({
                action: 'Retire',
                changes: Object.fromEntries(world.selectedForBulkAction().map(alias => [alias, { status: 'RETIRED' }])),
            });
        },

        /** Enters a made-up comment, and goes on to the review. No parameters. */
        async enterComment(...args) {
            parseDslArgs(args, {});

            world.planBulkAction({ action: 'Comment', commented: true });
            await driver.enterComment(world.plannedBulkAction().comment);
        },

        /** The review shows the action, what was entered, and each planting ticked. No parameters. */
        async checkReviewShowsBulkAction(...args) {
            parseDslArgs(args, {});

            await driver.reviewShows(world.plannedBulkAction());
        },

        /** Goes back from the review: the numbers entered to start are still there. No parameters. */
        async checkBackKeepsTheNumbersSown(...args) {
            parseDslArgs(args, {});

            await driver.backKeepsNumbersSown(world.plannedBulkAction().plantings);
        },

        /** Goes on to the review again. No parameters. */
        async reviewBulkAction(...args) {
            parseDslArgs(args, {});

            await driver.review();
        },

        /** Confirms the bulk action: the dialog closes, and a message counts the plantings. No parameters. */
        async confirmBulkAction(...args) {
            parseDslArgs(args, {});

            await driver.confirmBulkAction(world.plannedBulkAction());
            world.bulkActionIsDone();
        },

        /**
         * Confirming the bulk action is refused: the dialog stays open, says
         * nothing was saved, and names the `planting` that stands in the way.
         */
        async checkBulkActionIsRefusedFor(...args) {
            const params = parseDslArgs(args, { planting: planting() });

            await driver.bulkActionIsRefusedFor(world.plannedBulkAction(), world.plantingNamed(params.planting));
        },

        /** Leaves the bulk action dialog by Cancel. No parameters. */
        async cancelBulkAction(...args) {
            parseDslArgs(args, {});

            await driver.cancelBulkAction();
        },
    };
}

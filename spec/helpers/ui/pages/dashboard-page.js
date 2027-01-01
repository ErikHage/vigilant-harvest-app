import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import { year } from '../params';
import { routedPageSteps, shellComponents } from './routed-page';

/** The dashboard's front page, with its card for choosing the planting year, in words. */
export function createDashboardPage(world, driver) {
    return {
        ...shellComponents(world),
        ...routedPageSteps(driver),

        /** Chooses the `year` (one the test named) as the year to work on: picks it, and presses Set. */
        async chooseYear(...args) {
            const params = parseDslArgs(args, { year: year() });
            const { plantingYear } = world.plantingYearNamed(params.year);

            await driver.pickYear(plantingYear);
            await driver.offersSet(true);
            await driver.pressSet();
        },

        /**
         * Leaves the browser remembering the year after the `year`, which
         * doesn't exist: a fixture year is never the last of its worker's
         * slice, and no other worker makes the one after. The next page opened
         * by its URL reads it.
         */
        async rememberTheYearAfter(...args) {
            const params = parseDslArgs(args, { year: year() });

            await driver.rememberYear(world.plantingYearNamed(params.year).plantingYear + 1);
        },

        /** The card names the `year` as chosen, and offers no Set until another is picked. */
        async checkYearIsChosen(...args) {
            const params = parseDslArgs(args, { year: year() });

            await driver.showsYearChosen(world.plantingYearNamed(params.year).plantingYear);
            await driver.offersSet(false);
        },
    };
}

import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import { active, map, plot } from '../params';
import { routedPageSteps, shellComponents } from './routed-page';

/** The plots page, in words. */
export function createPlotsPage(world, driver) {
    return {
        ...shellComponents(world),
        ...routedPageSteps(driver),

        /** Adds a new plot, called `plot`, with made-up details, through the Add dialog. */
        async addPlot(...args) {
            const params = parseDslArgs(args, { plot: plot() });

            await driver.addPlot(world.newPlot(params.plot));
        },

        /**
         * Gives the `plot` a new made-up name, sizes and type through its Edit
         * dialog, and saves them. From here on the test's `plot` has them.
         */
        async editPlot(...args) {
            const params = parseDslArgs(args, { plot: plot() });

            const formerName = world.plotNamed(params.plot).friendlyName;
            await driver.editPlot(formerName, world.editPlot(params.plot));
        },

        /**
         * As `editPlot`, but clicks Update and nothing more: a save the service
         * refuses keeps the dialog open. The test's `plot` has the new details
         * from here on, saved or not; cleanup finds it by either name.
         */
        async tryToEditPlot(...args) {
            const params = parseDslArgs(args, { plot: plot() });

            const formerName = world.plotNamed(params.plot).friendlyName;
            await driver.tryToEditPlot(formerName, world.editPlot(params.plot));
        },

        /**
         * Makes the service refuse every plot saved from here on, as it does a
         * size that doesn't fit the `map` the test named: a 409 that names
         * the map. The service refuses only on the latest planting year's
         * maps, and a test can't be sure its year is the latest while other
         * workers add theirs, so the refusal is faked.
         */
        async refuseSavesAsNotFitting(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.refuseSavesAsNotFitting(world.mapNamed(params.map));
        },

        /**
         * After `tryToEditPlot`: the service refused the plot's new size,
         * which doesn't fit the `map` it's on. The dialog says why, as does
         * the page's alert.
         */
        async checkEditIsRejectedForNotFittingTheMap(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.editIsRejectedForNotFittingTheMap(world.mapNamed(params.map));
        },

        /** Opens the Add dialog, entering nothing. No parameters. */
        async openAddDialog(...args) {
            parseDslArgs(args, {});

            await driver.openAddDialog();
        },

        /** The open Add dialog offers Create only once the plot's required fields are given. No parameters. */
        async checkCreateNeedsTheRequiredFields(...args) {
            parseDslArgs(args, {});

            await driver.withholdsCreateWithNothingEntered();
        },

        /**
         * Clicks Create in the open Add dialog. No parameters. A save that succeeds
         * closes it; one the service refuses keeps it open, for a check to follow.
         */
        /**
         * The service refused the save: the dialog stays open, saying why
         * (`message`), as does the page's alert. Check it straight away: the
         * alert fades after three seconds.
         */
        /**
         * The `plot` is listed, with its details, and `active: yes | no` (default
         * yes).
         */
        async checkPlotListed(...args) {
            const params = parseDslArgs(args, { plot: plot(), active: active() });

            await driver.listsPlot(world.plotNamed(params.plot), params.active === 'yes');
        },

        /** Searching for the `plot`'s name finds it, and no other. */
        async checkPlotFound(...args) {
            const params = parseDslArgs(args, { plot: plot() });

            await driver.findsPlot(world.plotNamed(params.plot));
        },
    };
}

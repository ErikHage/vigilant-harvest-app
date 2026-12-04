import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import { dragBy, inches, map, plot, plots, position } from '../params';
import { createMapGrid } from '../components/map-grid';
import { shellComponents } from './routed-page';

/**
 * A map's edit page, in words. As the map's own page, it has no fixed URL: a
 * test opens it with `mapDetailsPage.edit()`. Each change to the layout is
 * remembered as the map's from the step on, so a test saves it before
 * checking the map.
 */
export function createMapEditPage(world, driver) {
    return {
        ...shellComponents(world),
        grid: createMapGrid(world, world.drivers.mapGrid),

        /** The browser is on the `map`'s edit page. */
        async checkIsShownFor(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.isShownFor(world.mapNamed(params.map));
        },

        /** The page found which map each plot is on in one call, and read no map but the `map`. */
        async checkReadsOnlyItsOwnMap(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.readsOnlyItsOwnMap(world.mapNamed(params.map));
        },

        /** Gives the `map` a made-up new name, description and size: 30' by 20'. */
        async editDetails(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.enterDetails(world.editMap(params.map));
        },

        /** Adds the `plot` to the `map`, through Add plot: placed at its north-west corner, unturned. */
        async addPlot(...args) {
            const params = parseDslArgs(args, { map: map(), plot: plot() });

            world.changeLayout(params.map, params.plot, 'place');
            await driver.addPlot(world.plotNamed(params.plot));
        },

        /** Moves the `plot` on the `map`: its corner `x` inches east and `y` inches south of the map's. */
        async movePlot(...args) {
            const params = parseDslArgs(args, { map: map(), plot: plot(), x: position(), y: position() });

            world.changeLayout(params.map, params.plot, 'move', params);
            await driver.movePlot(world.plotNamed(params.plot), params.x, params.y);
        },

        /**
         * Drags the `plot` on the `map`'s preview `east` and `south` inches
         * (either may be negative), with the mouse, or `by: touch`. It lands
         * on a whole inch, kept inside the map.
         */
        async dragPlot(...args) {
            const params = parseDslArgs(args, { map: map(), plot: plot(), east: inches(), south: inches(), by: dragBy() });

            world.changeLayout(params.map, params.plot, 'drag', params);
            const thePlot = world.plotNamed(params.plot);
            if (params.by === 'touch') {
                await driver.dragPlotByTouch(thePlot, params.east, params.south);
            } else {
                await driver.dragPlot(thePlot, params.east, params.south);
            }
        },

        /** Turns the `plot` on the `map` 90 degrees, or back, from its menu on the preview: kept inside the map. */
        async turnFromMenu(...args) {
            const params = parseDslArgs(args, { map: map(), plot: plot() });

            world.changeLayout(params.map, params.plot, 'turn');
            await driver.turnFromMenu(world.plotNamed(params.plot));
        },

        /** Takes the `plot` off the `map`, from its menu on the preview. */
        async removeFromMenu(...args) {
            const params = parseDslArgs(args, { map: map(), plot: plot() });

            world.changeLayout(params.map, params.plot, 'remove');
            await driver.removeFromMenu(world.plotNamed(params.plot));
        },

        /** The layout table and the preview place each plot on the `map` as this test has left it, and no other. */
        async checkLayout(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.showsLayout(world.mapNamed(params.map));
        },

        /**
         * The preview outlines in red exactly the `plot`s (comma-separated),
         * each past the map's edge or overlapping another plot.
         */
        async checkOutlined(...args) {
            const params = parseDslArgs(args, { plot: plots() });
            if (params.plot.length === 0) {
                throw new Error('checkOutlined: name the plots outlined, or use checkNoneOutlined');
            }

            await driver.outlines(params.plot.map(alias => world.plotNamed(alias)));
        },

        /** The preview outlines no plot, and names no problem under it. No parameters. */
        async checkNoneOutlined(...args) {
            parseDslArgs(args, {});

            await driver.outlinesNone();
        },

        /** Under the preview, the page says that the `plot`s overlap, and nothing more: two, comma-separated. */
        async checkNamesOverlap(...args) {
            const params = parseDslArgs(args, { plot: plots() });
            if (params.plot.length !== 2) {
                throw new Error(`checkNamesOverlap: name the two plots that overlap, not ${params.plot.length}`);
            }
            const [first, second] = params.plot.map(alias => world.plotNamed(alias));

            await driver.namesOverlap(first, second);
        },

        /** Under the preview, the page says that the `plot` does not fit on the map, and nothing more. */
        async checkNamesPlotPastEdge(...args) {
            const params = parseDslArgs(args, { plot: plot() });

            await driver.namesPlotPastEdge(world.plotNamed(params.plot));
        },

        /** Turns the `plot` on the `map` 90 degrees, or turns it back. */
        async turnPlot(...args) {
            const params = parseDslArgs(args, { map: map(), plot: plot() });

            world.changeLayout(params.map, params.plot, 'turn');
            await driver.turnPlot(world.plotNamed(params.plot));
        },

        /** Takes the `plot` off the `map`. */
        async removePlot(...args) {
            const params = parseDslArgs(args, { map: map(), plot: plot() });

            world.changeLayout(params.map, params.plot, 'remove');
            await driver.removePlot(world.plotNamed(params.plot));
        },

        /**
         * Clicks Save. No parameters. A save that works goes back to the
         * map's page; one the service refuses stays, for a check to follow.
         */
        async save(...args) {
            parseDslArgs(args, {});

            await driver.pressSave();
        },

        /** Goes back to the map's page, saving nothing. No parameters. */
        async cancel(...args) {
            parseDslArgs(args, {});

            await driver.cancel();
        },

        /** After `save`: the service refused the layout, as the `plot`s overlap: two, comma-separated. */
        async checkSaveIsRejectedForOverlap(...args) {
            const params = parseDslArgs(args, { plot: plots() });
            if (params.plot.length !== 2) {
                throw new Error(`checkSaveIsRejectedForOverlap: name the two plots that overlap, not ${params.plot.length}`);
            }
            const [first, second] = params.plot.map(alias => world.plotNamed(alias));

            await driver.saveIsRejectedForOverlap(first, second);
        },

        /** Add plot lists the `plot`, saying it's on the `map` the test named, and won't let it be chosen. */
        async checkWithholdsPlotOnAnotherMap(...args) {
            const params = parseDslArgs(args, { plot: plot(), map: map() });

            await driver.withholdsPlotOnAnotherMap(world.plotNamed(params.plot), world.mapNamed(params.map));
        },
    };
}

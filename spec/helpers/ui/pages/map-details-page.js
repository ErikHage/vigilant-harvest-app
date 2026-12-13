import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import { map, plot } from '../params';
import { createMapGrid } from '../components/map-grid';
import { shellComponents } from './routed-page';

// The plot called `alias` as it is placed on the map called `mapAlias`
function placedOn(world, mapAlias, alias) {
    const { friendlyName } = world.plotNamed(alias);
    const placed = world.mapNamed(mapAlias).placements.find(each => each.friendlyName === friendlyName);
    if (placed === undefined) {
        throw new Error(`the plot "${alias}" isn't on the map "${mapAlias}" in this test -- place it with garden.hasMap`);
    }
    return placed;
}

/**
 * A map's own page, in words. It has no fixed URL, so not the routed pages'
 * steps: a map's id is the service's, so a test opens it from the maps page,
 * or opens one that doesn't exist with `openUnknown`.
 */
export function createMapDetailsPage(world, driver) {
    return {
        ...shellComponents(world),
        grid: createMapGrid(world, world.drivers.mapGrid),

        /**
         * Deletes the `map`, by Delete and then Delete in the confirmation,
         * which names it and says its plots are kept. A map deleted goes back
         * to the maps page.
         */
        async deleteMap(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.deleteMap(world.mapNamed(params.map), true);
        },

        /** Opens Delete for the `map`, checks it names it and its plots, as `deleteMap` does, and cancels. */
        async cancelDeletingMap(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.deleteMap(world.mapNamed(params.map), false);
        },

        /** Opens the map's edit page, by Edit. No parameters. */
        async edit(...args) {
            parseDslArgs(args, {});

            await driver.edit();
        },

        /** Opens the page of a map the service doesn't have. No parameters. */
        async openUnknown(...args) {
            parseDslArgs(args, {});

            await driver.openUnknown(world.newUnknownMapId());
        },

        /** The browser is on the `map`'s page. */
        async checkIsShownFor(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.isShownFor(world.mapNamed(params.map));
        },

        /** The page shows the `map`: its description and size, and each of its plots drawn where it's placed. */
        async checkShowsMap(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.showsMap(world.mapNamed(params.map));
        },

        /** Each plot on the `map` has its whole name drawn inside it, a turned one too. */
        async checkNamesFitTheirPlots(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.namesFitTheirPlots(world.mapNamed(params.map));
        },

        /** The map has no plots on it, and the page says so. No parameters. */
        async checkShowsNoPlots(...args) {
            parseDslArgs(args, {});

            await driver.showsNoPlots();
        },

        /** Points at the `plot` on the map. */
        async pointAt(...args) {
            const params = parseDslArgs(args, { plot: plot() });

            await driver.pointAt(world.plotNamed(params.plot));
        },

        /** Taps the `plot` on the map, as on a touch screen. */
        async tap(...args) {
            const params = parseDslArgs(args, { plot: plot() });

            await driver.tap(world.plotNamed(params.plot));
        },

        /** Taps the map off every plot. No parameters. */
        async tapOffThePlots(...args) {
            parseDslArgs(args, {});

            await driver.tapOffThePlots();
        },

        /** A card shows the details of the `plot`, as it's placed on the `map`. */
        async checkShowsCardFor(...args) {
            const params = parseDslArgs(args, { map: map(), plot: plot() });

            await driver.showsCardFor(placedOn(world, params.map, params.plot));
        },

        /** The `plot` is drawn as inactive. */
        async checkDrawsAsInactive(...args) {
            const params = parseDslArgs(args, { plot: plot() });

            await driver.drawsAsInactive(world.plotNamed(params.plot));
        },

        /** No plot's card shows. Check it right after the step that hid it. No parameters. */
        async checkShowsNoCard(...args) {
            parseDslArgs(args, {});

            await driver.showsNoCard();
        },

        /** After `openUnknown`: the page says the map wasn't found, and nothing more. No parameters. */
        async checkSaysTheMapWasNotFound(...args) {
            parseDslArgs(args, {});

            await driver.saysAMapIsMissing(world.unknownMapId());
        },
    };
}

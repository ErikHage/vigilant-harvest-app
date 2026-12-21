import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import { map, maps, optionalMap, year } from '../params';
import { routedPageSteps, shellComponents } from './routed-page';

/** The maps page, the maps of the planting year chosen, in words. */
export function createMapsPage(world, driver) {
    return {
        ...shellComponents(world),
        ...routedPageSteps(driver),

        /** Filters by the `map`'s name. */
        async filter(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.filter(world.mapNamed(params.map).name);
        },

        /**
         * Creates a map called `map` through Create Map, 12' 6" by 3', with a
         * made-up description. It's made in the planting year chosen, which
         * `year` names: the test chose it. With `like`, it has the name of the
         * map the test named there. A map created opens its own page.
         */
        async createMap(...args) {
            const params = parseDslArgs(args, { map: map(), year: year(), like: optionalMap() });

            const name = params.like === undefined ? undefined : world.mapNamed(params.like).name;
            await driver.createMap(world.newMap(params.map, params.year, { name }));
        },

        /** Opens Create Map, entering nothing. No parameters. */
        async openCreateDialog(...args) {
            parseDslArgs(args, {});

            await driver.openCreateDialog();
        },

        /** The open Create Map dialog offers Create only once a name and both sizes are given. No parameters. */
        async checkCreateNeedsTheRequiredFields(...args) {
            parseDslArgs(args, {});

            await driver.withholdsCreateWithNothingEntered();
        },

        /** Tries to create another map with the name of the `map` the test named, which the service refuses. */
        async createMapNamedLike(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.tryToCreateMap(world.mapNamed(params.map));
        },

        /** After `createMapNamedLike`: the dialog stays open, saying the name is taken, as does the page's alert. */
        async checkCreateIsRejectedAsTaken(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.createIsRejectedAsTaken(world.mapNamed(params.map));
        },

        /** Opens the `map`'s page from its name in the table. */
        async openMap(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.openMap(world.mapNamed(params.map));
        },

        /** Filters by text that no map's name or description holds. No parameters. */
        async filterForNoMap(...args) {
            parseDslArgs(args, {});

            await driver.filter(world.noSuchMapText());
        },

        /** The table lists these `map`s, by alias, comma-separated, with their descriptions and sizes, and no others. */
        async checkListsOnly(...args) {
            const params = parseDslArgs(args, { map: maps() });

            await driver.listsOnly(params.map.map(alias => world.mapNamed(alias)));
        },

        /** The table lists no map. No parameters. */
        async checkListsNone(...args) {
            parseDslArgs(args, {});

            await driver.listsNone();
        },

        /** The table says the `year` the test chose has no maps. */
        async checkListsNoneIn(...args) {
            const params = parseDslArgs(args, { year: year() });

            await driver.listsNoneIn(world.plantingYearNamed(params.year).plantingYear);
        },

        /**
         * The table lists every map, the `map`s named among them,
         * comma-separated, sorted by name.
         */
        async checkListsEveryMapByName(...args) {
            const params = parseDslArgs(args, { map: maps() });

            await driver.listsEveryMapByName(params.map.map(alias => world.mapNamed(alias)));
        },
    };
}

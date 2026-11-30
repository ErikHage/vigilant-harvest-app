import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import { map, maps } from '../params';
import { routedPageSteps, shellComponents } from './routed-page';

/** The maps page, every map, in words. */
export function createMapsPage(world, driver) {
    return {
        ...shellComponents(world),
        ...routedPageSteps(driver),

        /** Filters by the `map`'s name. */
        async filter(...args) {
            const params = parseDslArgs(args, { map: map() });

            await driver.filter(world.mapNamed(params.map).name);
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

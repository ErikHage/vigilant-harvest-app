import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import { gridChoice, gridSpacing } from '../params';

// Each spacing a step can name, in inches
const inchesOf = { '6 in': 6, '1 ft': 12, '2 ft': 24, '5 ft': 60, '10 ft': 120 };

/**
 * The grid of a map's drawing, in words: its key and its Grid select, under
 * the drawing. The map's page and the edit page's preview both expose it as
 * `grid`.
 */
export function createMapGrid(world, driver) {
    return {
        /** Chooses the grid's `spacing` from its select: `auto`, the map's own, or one of 6 in, 1 ft, 2 ft, 5 ft and 10 ft. */
        async choose(...args) {
            const params = parseDslArgs(args, { spacing: gridChoice() });

            await driver.choose(params.spacing === 'auto' ? 'auto' : inchesOf[params.spacing]);
        },

        /** The grid's squares are `spacing` across, every tenth line stronger, and the key under the drawing says so. */
        async checkShows(...args) {
            const params = parseDslArgs(args, { spacing: gridSpacing() });

            await driver.shows(inchesOf[params.spacing]);
        },
    };
}

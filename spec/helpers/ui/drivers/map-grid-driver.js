import { expectAttribute, expectText } from './assertions';
import { feetAndInches } from './lengths';
import { chooseOption } from './select';

/**
 * The grid of a map's drawing, as Playwright sees it: the SVG's grid lines,
 * each a `line.grid-line`, the west-to-east ones first; a key under the
 * drawing, `.map-grid-key`; and a select named "Grid", whose first option,
 * "Auto (...)", is the map's own spacing. One drawing is on the page.
 */
export function createMapGridDriver(page) {
    const main = page.getByRole('main');
    const lines = main.locator('svg.garden-map line.grid-line');
    const key = main.locator('.map-grid-key');
    const select = main.getByRole('combobox', { name: 'Grid' });

    return {
        /** Chooses `spacing`, in inches, or 'auto'. */
        async choose(spacing) {
            await chooseOption(page, select, spacing === 'auto' ? /^Auto \(/ : feetAndInches(spacing));
        },

        /** The first two lines west to east are `spacing` inches apart, and the key says so. */
        async shows(spacing) {
            const what = `drawing the map's grid in ${feetAndInches(spacing)} squares`;

            await expectText(key, `Grid: ${feetAndInches(spacing)} squares, a stronger line every ${feetAndInches(spacing * 10)}`, what);
            await expectAttribute(lines.nth(0), 'x1', String(spacing), what);
            await expectAttribute(lines.nth(1), 'x1', String(spacing * 2), what);
        },
    };
}

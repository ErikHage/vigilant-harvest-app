import { expectAttribute, expectCount, expectHidden, expectText, expectThat, expectUrl, expectVisible } from './assertions';
import { feetAndInches } from './lengths';
import { loadErrorSays } from './messages';
import { escaped, openPath, urlOf } from './urls';

const sizeOf = (length, width) => `${feetAndInches(length)} × ${feetAndInches(width)}`;

// A plot's extents on the map: its length runs west to east and its width
// north to south, swapped when it's turned. Restated from the service's rule
const extentsOf = ({ lengthInInches, widthInInches, rotated }) =>
    (rotated ? [widthInInches, lengthInInches] : [lengthInInches, widthInInches]);

/**
 * A map's own page, as Playwright sees it: the map's name as the page's
 * heading, its description and size, and the map drawn as an SVG, one unit an
 * inch. Each placed plot is a group with the `img` role, named for the plot,
 * holding its rectangle. Pointing at a plot, or tapping it, shows a card of
 * its details, in a `tooltip`.
 */
export function createMapDetailsPageDriver(page, pageErrors) {
    const main = page.getByRole('main');
    const heading = main.getByRole('heading', { level: 1 });
    const drawing = main.locator('svg.garden-map');
    const plots = drawing.getByRole('img');
    const plotNamed = name => drawing.getByRole('img', { name, exact: true });
    // The card's content, inside the tooltip: Vuetify keeps the tooltip's own
    // element, role and all, in the page after it closes, and removes only
    // what's in it
    const card = page.getByRole('tooltip').locator('.map-plot-card');

    return {
        /**
         * Opens Delete Map, which names the map and says what becomes of its
         * plots, which are kept, then clicks Delete, or Cancel when
         * `confirm` is false, and waits for the dialog to close.
         */
        async deleteMap({ name, placements }, confirm) {
            const what = `${confirm ? 'deleting' : 'not deleting'} the map ${name}`;
            const dialog = page.getByRole('dialog');
            const count = placements.length;
            // The dialog's words for the plots, restated
            const plotsKept = count === 0 ? 'It has no plots on it.'
                : count === 1 ? 'Its plot is kept, free to place on another map.'
                    : `Its ${count} plots are kept, free to place on another map.`;

            await main.getByRole('button', { name: 'Delete', exact: true }).click();
            await expectText(dialog.locator('.delete-map-question'), `Delete the map "${name}"?`, what);
            await expectText(dialog.locator('.delete-map-plots'), plotsKept, what);
            await dialog.getByRole('button', { name: confirm ? 'Delete' : 'Cancel', exact: true }).click();
            await expectHidden(dialog, what);
        },

        async edit() {
            await main.getByRole('link', { name: 'Edit', exact: true }).click();
        },

        async openUnknown(mapId) {
            await openPath(page, `dashboard/maps/${mapId}`);
        },

        /** At a map's page, titled with the map's name. */
        async isShownFor({ name }) {
            const what = `showing the map ${name}`;

            await expectUrl(page, new RegExp(`^${escaped(urlOf('dashboard/maps/'))}[^/]+$`), what);
            await expectText(heading, name, what);
        },

        /**
         * The map's description, size and planting year, then the map drawn
         * to its size, with each of `placements` where it's placed, to the
         * extents it was placed at, and no other plot.
         */
        async showsMap({ name, description, plantingYear, lengthInInches, widthInInches, placements }) {
            const what = `showing the map ${name}`;

            await expectText(main.locator('.map-description'), description, what);
            await expectText(main.locator('.map-size-summary'), sizeOf(lengthInInches, widthInInches), what);
            await expectText(main.locator('.map-year'), `Planting year ${plantingYear}`, what);
            await expectAttribute(drawing.locator('rect.map-ground'), 'width', String(lengthInInches), what);
            await expectAttribute(drawing.locator('rect.map-ground'), 'height', String(widthInInches), what);
            await expectCount(plots, placements.length, what);
            for (const placed of placements) {
                const rect = plotNamed(placed.friendlyName).locator('rect');
                const [length, width] = extentsOf(placed);
                await expectAttribute(rect, 'x', String(placed.x), `${what}: ${placed.friendlyName}`);
                await expectAttribute(rect, 'y', String(placed.y), `${what}: ${placed.friendlyName}`);
                await expectAttribute(rect, 'width', String(length), `${what}: ${placed.friendlyName}`);
                await expectAttribute(rect, 'height', String(width), `${what}: ${placed.friendlyName}`);
            }
        },

        /**
         * Each of `placements` has its whole name drawn inside its rectangle,
         * as the browser lays the text out: the name's lines, read together,
         * are the name (spaces aside, since a line may end at one), and the
         * text's box lies within the plot's.
         */
        async namesFitTheirPlots({ name, placements }) {
            const what = `the plots' names on the map ${name}`;

            for (const placed of placements) {
                const plot = plotNamed(placed.friendlyName);
                await expectVisible(plot.locator('text'), `${what}: ${placed.friendlyName}`);
                const drawn = await plot.evaluate(group => {
                    const box = element => {
                        const { x, y, width, height } = element.getBBox();
                        return { left: x, top: y, right: x + width, bottom: y + height };
                    };
                    return {
                        lines: [...group.querySelectorAll('tspan')].map(line => line.textContent),
                        plot: box(group.querySelector('rect')),
                        name: box(group.querySelector('text')),
                    };
                });
                const unspaced = text => text.replace(/\s/g, '');
                expectThat(unspaced(drawn.lines.join('')) === unspaced(placed.friendlyName), 'the whole name',
                    JSON.stringify(drawn.lines), `${what}: ${placed.friendlyName}`);
                const inside = drawn.name.left >= drawn.plot.left && drawn.name.right <= drawn.plot.right
                    && drawn.name.top >= drawn.plot.top && drawn.name.bottom <= drawn.plot.bottom;
                expectThat(inside, 'the name inside the plot', JSON.stringify({ plot: drawn.plot, name: drawn.name }), `${what}: ${placed.friendlyName}`);
            }
        },

        /** The map has no plots drawn on it, and says so. */
        async showsNoPlots() {
            const what = 'showing a map with no plots';

            await expectVisible(drawing, what);
            await expectText(main.locator('.map-empty'), 'No plots on this map yet', what);
            await expectCount(plots, 0, what);
        },

        async pointAt({ friendlyName }) {
            await plotNamed(friendlyName).hover();
        },

        async tap({ friendlyName }) {
            await plotNamed(friendlyName).tap();
        },

        /** Taps the map's top-left corner, in the margin around the map: on the drawing, off every plot. */
        async tapOffThePlots() {
            await drawing.tap({ position: { x: 2, y: 2 } });
        },

        /**
         * The card shows the plot's name, type, size on the map, and place from
         * the map's north-west corner, then Rotated and Inactive, each only
         * when it is.
         */
        async showsCardFor(placed) {
            const what = `showing the card of the plot ${placed.friendlyName}`;
            const [length, width] = extentsOf(placed);

            await expectVisible(card, what);
            await expectText(card.locator('.map-plot-card__name'), placed.friendlyName, what);
            await expectText(card.locator('.map-plot-card__line'), [
                placed.plotType,
                `${sizeOf(length, width)} on the map`,
                `${feetAndInches(placed.x)} from the west edge, ${feetAndInches(placed.y)} from the north edge`,
                ...(placed.rotated ? ['Rotated'] : []),
                ...(placed.isActive ? [] : ['Inactive']),
            ], what);
        },

        /** Drawn faded and dashed, as an inactive plot is. */
        async drawsAsInactive({ friendlyName }) {
            await expectAttribute(plotNamed(friendlyName), 'class', /\bmap-plot--inactive\b/,
                `drawing the inactive plot ${friendlyName}`);
        },

        /** Right after the step that hid it. */
        async showsNoCard() {
            await expectHidden(card, 'hiding the plot card');
        },

        /**
         * For a map the service doesn't have, the page says so, draws nothing,
         * and throws nothing. A throw would come as the load error is set, so
         * the errors are read once it shows.
         */
        async saysAMapIsMissing(mapId) {
            const what = `opening the unknown map ${mapId}`;

            await loadErrorSays(page, 'Map not found', what);
            await expectCount(drawing, 0, what);
            const thrown = pageErrors.messages();
            expectThat(thrown.length === 0, 'no error thrown in the page', JSON.stringify(thrown), what);
        },
    };
}

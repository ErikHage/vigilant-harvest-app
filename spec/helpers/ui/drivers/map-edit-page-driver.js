import {
    expectAttribute, expectChecked, expectCount, expectEventually, expectHidden, expectText, expectThat, expectUrl,
    expectValue, expectVisible,
} from './assertions';
import { chooseOption, showOption } from './select';
import { messageSays } from './messages';
import { escaped, urlOf } from './urls';
import { serviceUrl } from '../setup/config';
import { status } from '../support/status-codes';

// Under the service's own base, so none of the dev server's files, such as
// `/src/.../maps/MapEditPage.vue`, can match
const servicePath = new URL(serviceUrl).pathname;
const placementsList = new RegExp(`^${escaped(servicePath)}/maps/placements$`);
const aMapReadOtherThan = mapId =>
    new RegExp(`^${escaped(servicePath)}/maps/(?!placements$|${escaped(mapId)}$)[^/]+$`);

/**
 * A map's edit page, as Playwright sees it: its heading, "Edit <map>", the
 * map's fields, a table of the plots placed on it, each row named for its
 * plot, with its place in inches and a Rotate switch, an "Add plot" select,
 * and a preview. Save and Cancel are beside the heading. On the preview, an
 * SVG one unit an inch, each plot is a group with the `img` role, named for
 * the plot: it can be dragged, and a right-click opens its menu. A plot the
 * service would refuse has the `map-plot--problem` class, and a red outline
 * drawn over every plot; a line under the preview names each problem.
 */
export function createMapEditPageDriver(page, serviceCalls) {
    const main = page.getByRole('main');
    const heading = main.getByRole('heading', { level: 1 });
    const save = main.getByRole('button', { name: 'Save', exact: true });
    const addPlot = main.getByRole('combobox', { name: 'Add plot' });
    const preview = main.locator('svg.garden-map');
    const previewPlot = name => preview.getByRole('img', { name, exact: true });
    const menu = page.locator('.map-plot-menu');
    const outlinedPlots = preview.locator('g.map-plot--problem');
    const outlines = preview.locator('rect.map-plot-outline');
    const problems = main.locator('.layout-problems');
    const overlapOf = (a, b) => `Plots "${escaped(a.friendlyName)}" and "${escaped(b.friendlyName)}" overlap`;

    // Opens the plot's menu, chooses the item, and waits for the menu to
    // fade, as a gardener would. A menu still fading is still in the page,
    // and the next menu's items would be looked for in it
    async function choose(friendlyName, item) {
        const what = `choosing from the menu of ${friendlyName}`;
        await previewPlot(friendlyName).click({ button: 'right' });
        await expectVisible(menu, what);
        await item.click();
        await expectHidden(menu, what);
    }

    // Where a drag of the plot `east` and `south` inches starts and ends,
    // in whole screen pixels: from the middle of the plot's rectangle, by
    // the preview's own pixels to an inch. A pixel off is under an inch
    // only above 1 pixel to an inch, so a smaller preview is refused. The
    // plot is scrolled to the middle of the screen, leaving room to drag it
    // any way
    async function dragPoints(friendlyName, east, south) {
        const plot = previewPlot(friendlyName);
        await plot.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'center' }));
        const box = await plot.locator('rect').boundingBox();
        const { a, d } = await preview.evaluate(svg => {
            const ctm = svg.getScreenCTM();
            return { a: ctm.a, d: ctm.d };
        });
        if (a < 1.1 || d < 1.1) {
            throw new Error(`the preview is ${a.toFixed(2)} pixels to an inch: too small for a drag to land on a whole inch -- use a larger viewport`);
        }
        const from = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
        const to = { x: Math.round(from.x + east * a), y: Math.round(from.y + south * d) };
        const viewport = page.viewportSize();
        if (to.x < 0 || to.y < 0 || to.x >= viewport.width || to.y >= viewport.height) {
            throw new Error(`a drag of ${friendlyName} ${east}" east and ${south}" south ends off the screen, at ${to.x}, ${to.y} -- drag it less far`);
        }
        return { from, to };
    }

    return {
        /** At the map's edit page, headed with its saved name, showing its planting year, which can't be changed. */
        async isShownFor({ name, plantingYear }) {
            const what = `editing the map ${name}`;
            const year = main.getByRole('textbox', { name: 'Planting year', exact: true });

            await expectUrl(page, new RegExp(`^${escaped(urlOf('dashboard/maps/'))}[^/]+/edit$`), what);
            await expectText(heading, `Edit ${name}`, what);
            await expectValue(year, String(plantingYear), what);
            await expectAttribute(year, 'readonly', '', what);
        },

        /** Types the map's new name, description and size, in inches. */
        async enterDetails({ name, description, lengthInInches, widthInInches }) {
            await main.getByRole('textbox', { name: 'Name' }).fill(name);
            await main.getByRole('textbox', { name: 'Description' }).fill(description);
            await main.getByRole('spinbutton', { name: 'Length (inches)' }).fill(String(lengthInInches));
            await main.getByRole('spinbutton', { name: 'Width (inches)' }).fill(String(widthInInches));
        },

        async addPlot({ friendlyName }) {
            await chooseOption(page, addPlot, friendlyName);
        },

        async movePlot({ friendlyName }, x, y) {
            await main.getByLabel(`${friendlyName} from the west`, { exact: true }).fill(String(x));
            await main.getByLabel(`${friendlyName} from the north`, { exact: true }).fill(String(y));
        },

        /** Drags the plot on the preview with the mouse, in ten steps. */
        async dragPlot({ friendlyName }, east, south) {
            const { from, to } = await dragPoints(friendlyName, east, south);
            await page.mouse.move(from.x, from.y);
            await page.mouse.down();
            await page.mouse.move(to.x, to.y, { steps: 10 });
            await page.mouse.up();
        },

        /**
         * Drags the plot on the preview with a finger, in ten steps. Playwright
         * has no touch drag, so the touches go to Chrome over CDP, as a touch
         * screen sends them. The context needs `hasTouch`.
         */
        async dragPlotByTouch({ friendlyName }, east, south) {
            const { from, to } = await dragPoints(friendlyName, east, south);
            const cdp = await page.context().newCDPSession(page);
            try {
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
                for (let step = 1; step <= 10; step++) {
                    const at = { x: from.x + (to.x - from.x) * step / 10, y: from.y + (to.y - from.y) * step / 10 };
                    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] });
                }
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            } finally {
                await cdp.detach();
            }
        },

        /** Right-clicks the plot on the preview, and chooses Rotate, or Unrotate, from its menu. */
        async turnFromMenu({ friendlyName }) {
            await choose(friendlyName, menu.getByText(/^(Rotate|Unrotate)$/));
        },

        /** Right-clicks the plot on the preview, and chooses Remove from its menu. */
        async removeFromMenu({ friendlyName }) {
            await choose(friendlyName, menu.getByText('Remove', { exact: true }));
        },

        /**
         * The layout table holds each of `placements`, its place and its turn,
         * and no other plot; the preview draws each where the table says.
         */
        async showsLayout({ name, placements }) {
            const what = `editing the layout of the map ${name}`;

            await expectCount(main.locator('.map-layout__row'), placements.length, what);
            await expectCount(preview.getByRole('img'), placements.length, what);
            for (const { friendlyName, x, y, rotated, lengthInInches, widthInInches } of placements) {
                const plotWhat = `${what}: ${friendlyName}`;
                const [length, width] = rotated ? [widthInInches, lengthInInches] : [lengthInInches, widthInInches];
                await expectValue(main.getByLabel(`${friendlyName} from the west`, { exact: true }), String(x), plotWhat);
                await expectValue(main.getByLabel(`${friendlyName} from the north`, { exact: true }), String(y), plotWhat);
                await expectChecked(main.getByLabel(`Rotate ${friendlyName}`, { exact: true }), rotated, plotWhat);
                const rect = previewPlot(friendlyName).locator('rect');
                await expectAttribute(rect, 'x', String(x), plotWhat);
                await expectAttribute(rect, 'y', String(y), plotWhat);
                await expectAttribute(rect, 'width', String(length), plotWhat);
                await expectAttribute(rect, 'height', String(width), plotWhat);
            }
        },

        /** The preview outlines these plots, and no other: each has the class, and there's an outline for each. */
        async outlines(plotsOutlined) {
            const what = `outlining ${plotsOutlined.map(each => each.friendlyName).join(' and ')} on the preview`;

            for (const { friendlyName } of plotsOutlined) {
                await expectAttribute(previewPlot(friendlyName), 'class', /\bmap-plot--problem\b/, what);
            }
            await expectCount(outlinedPlots, plotsOutlined.length, what);
            await expectCount(outlines, plotsOutlined.length, what);
        },

        async outlinesNone() {
            const what = 'outlining no plot on the preview';

            await expectCount(outlinedPlots, 0, what);
            await expectCount(outlines, 0, what);
            await expectCount(problems, 0, what);
        },

        /** The line under the preview names the two plots as overlapping, in either order, and nothing else. */
        async namesOverlap(first, second) {
            const what = `naming the overlap of ${first.friendlyName} and ${second.friendlyName} under the preview`;

            await expectText(problems, new RegExp(`^(${overlapOf(first, second)}|${overlapOf(second, first)})$`), what);
        },

        async namesPlotPastEdge({ friendlyName }) {
            const what = `naming ${friendlyName} as past the map's edge under the preview`;

            await expectText(problems, `Plot "${friendlyName}" does not fit on the map`, what);
        },

        async turnPlot({ friendlyName }) {
            await main.getByLabel(`Rotate ${friendlyName}`, { exact: true }).click();
        },

        async removePlot({ friendlyName }) {
            await main.getByRole('button', { name: `Remove ${friendlyName}`, exact: true }).click();
        },

        /** Clicks Save, and nothing more: a save that works goes back to the map's page, and one refused stays. */
        async pressSave() {
            await save.click();
        },

        async cancel() {
            await main.getByRole('link', { name: 'Cancel', exact: true }).click();
        },

        /**
         * The service refused the layout because the two plots overlap (400):
         * the page stays, saying so, and the plot named first in the message
         * is either one. A toast says so too.
         */
        async saveIsRejectedForOverlap(first, second) {
            const what = `saving a layout where ${first.friendlyName} and ${second.friendlyName} overlap`;
            const reason = new RegExp(`^(${overlapOf(first, second)}|${overlapOf(second, first)})$`);

            // A toast, which goes, and the save's alert, which stays
            await messageSays(page, reason, what);
            await expectText(main.locator('.save-error'), reason, what);
            await expectVisible(save, what);
        },

        /**
         * Once the placements are read: the page read them in one call, and
         * read no map but its own. Its own map's id is in the page's URL, as
         * a test never learns it.
         */
        async readsOnlyItsOwnMap({ name }) {
            const what = `opening the edit page of the map ${name}`;

            await expectEventually(() => serviceCalls.wereAnswered('GET', placementsList, status.ok),
                'the placements read (200)', what);
            const mapId = new URL(page.url()).pathname.split('/').at(-2);
            const placementReads = serviceCalls.countMade('GET', placementsList);
            expectThat(placementReads === 1, 'one read of the placements', `${placementReads} made`, what);
            const otherMapReads = serviceCalls.countMade('GET', aMapReadOtherThan(mapId));
            expectThat(otherMapReads === 0, 'no read of another map', `${otherMapReads} made`, what);
        },

        /** Add plot lists the plot, saying the map it's on, and won't let it be chosen. */
        async withholdsPlotOnAnotherMap({ friendlyName }, { name }) {
            const what = `offering the plot ${friendlyName}, which is on the map ${name}`;
            const option = await showOption(page, addPlot, new RegExp(`^${escaped(friendlyName)}\\b`));

            await expectText(option, new RegExp(`${escaped(friendlyName)}\\s*on ${escaped(name)}`), what);
            // Vuetify marks a disabled option by its class alone, with no
            // aria-disabled: so the class, then a click that places nothing
            await expectAttribute(option, 'class', /\bv-list-item--disabled\b/, what);
            await option.click({ force: true });
            await page.keyboard.press('Escape');
            await expectCount(main.getByLabel(`${friendlyName} from the west`, { exact: true }), 0, what);
        },
    };
}

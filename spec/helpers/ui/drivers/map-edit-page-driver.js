import { expectAttribute, expectCount, expectText, expectUrl, expectVisible } from './assertions';
import { chooseOption, showOption } from './select';
import { escaped, urlOf } from './urls';

/**
 * A map's edit page, as Playwright sees it: its heading, "Edit <map>", the
 * map's fields, a table of the plots placed on it, each row named for its
 * plot, with its place in inches and a Rotate switch, an "Add plot" select,
 * and a preview. Save and Cancel are beside the heading.
 */
export function createMapEditPageDriver(page) {
    const main = page.getByRole('main');
    const heading = main.getByRole('heading', { level: 1 });
    const save = main.getByRole('button', { name: 'Save', exact: true });
    const addPlot = main.getByRole('combobox', { name: 'Add plot' });

    return {
        /** At the map's edit page, headed with its saved name. */
        async isShownFor({ name }) {
            const what = `editing the map ${name}`;

            await expectUrl(page, new RegExp(`^${escaped(urlOf('dashboard/maps/'))}[^/]+/edit$`), what);
            await expectText(heading, `Edit ${name}`, what);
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
         * is either one. The page's own alert says so too, and fades.
         */
        async saveIsRejectedForOverlap(first, second) {
            const what = `saving a layout where ${first.friendlyName} and ${second.friendlyName} overlap`;
            const pair = (a, b) => `Plots "${escaped(a.friendlyName)}" and "${escaped(b.friendlyName)}" overlap`;
            const reason = new RegExp(`^(${pair(first, second)}|${pair(second, first)})$`);

            // The page's own alert, which fades, and the save's, which stays
            await expectText(main.locator('.v-alert:not(.save-error)'), reason, what);
            await expectText(main.locator('.save-error'), reason, what);
            await expectVisible(save, what);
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

import { expectDisabled, expectHidden, expectText, expectThat, expectVisible } from './assertions';
import { saveIsRejectedSaying } from './messages';
import { createRoutedPageDriver } from './routed-page-driver';
import { escaped } from './urls';

const exactly = text => new RegExp(`^\\s*${escaped(text)}\\s*$`);

// The page shows sizes in feet and inches, restated here rather than imported
// from the app: 150 inches is 12' 6", 36 is 3', 6 is 6"
function feetAndInches(inches) {
    const feet = Math.floor(inches / 12);
    const rest = inches % 12;
    if (feet === 0) return `${rest}"`;
    if (rest === 0) return `${feet}'`;
    return `${feet}' ${rest}"`;
}

const sizeOf = ({ lengthInInches, widthInInches }) =>
    `${feetAndInches(lengthInInches)} × ${feetAndInches(widthInInches)}`;

/**
 * The maps page: every map, by name, in an FrDataTable, with a filter and a
 * count. The list holds every map, other tests' and the gardener's own, so
 * checks name only what the test made.
 */
export function createMapsPageDriver(page) {
    const main = page.getByRole('main');
    // FrDataTable, with every map on one page: one row a map, or one saying there are none
    const rows = main.locator('tbody tr');
    const names = rows.locator('td:first-child');
    const rowOf = name => rows.filter({ has: page.locator('td:first-child', { hasText: exactly(name) }) });
    // Beside the title: "<shown> of <all> maps"
    const count = main.locator('.map-count');
    const dialog = page.getByRole('dialog');
    const create = dialog.getByRole('button', { name: 'Create', exact: true });

    async function fillIn({ name, description, lengthInInches, widthInInches }) {
        await dialog.getByRole('textbox', { name: 'Name' }).fill(name);
        await dialog.getByRole('textbox', { name: 'Description' }).fill(description);
        await dialog.getByRole('spinbutton', { name: 'Length (inches)' }).fill(String(lengthInInches));
        await dialog.getByRole('spinbutton', { name: 'Width (inches)' }).fill(String(widthInInches));
    }

    return {
        ...createRoutedPageDriver(page, {
            name: 'the maps page',
            path: 'dashboard/maps',
            marker: main => main.getByRole('heading', { level: 1, name: 'Maps', exact: true }),
        }),

        async openCreateDialog() {
            await main.getByRole('button', { name: 'Create Map' }).click();
            await expectVisible(dialog.getByText('Create Map', { exact: true }), 'opening the Create Map dialog');
        },

        /** Creates the map through Create Map, and waits for the dialog to close. */
        async createMap(map) {
            const what = `creating the map ${map.name}`;

            await this.openCreateDialog();
            await fillIn(map);
            await create.click();
            await expectHidden(dialog, what);
        },

        /** Fills in Create Map with `map`'s details and clicks Create, and nothing more: a refused save keeps it open. */
        async tryToCreateMap(map) {
            await this.openCreateDialog();
            await fillIn(map);
            await create.click();
        },

        /** With nothing entered, the Create Map dialog withholds Create. */
        async withholdsCreateWithNothingEntered() {
            await expectDisabled(create, 'the Create Map dialog, before anything is entered');
        },

        /**
         * The service refused the map for its name: the dialog stays open,
         * saying so, as does a toast.
         */
        async createIsRejectedAsTaken({ name }) {
            await saveIsRejectedSaying(page, 'Map name already in use', `creating a second map called ${name}`);
        },

        /** Opens the map's page from its name in the table, filtering to it first. */
        async openMap({ name }) {
            await this.filter(name);
            await rowOf(name).getByRole('link', { name, exact: true }).click();
        },

        async filter(text) {
            await main.getByRole('textbox', { name: 'Filter maps' }).fill(text);
        },

        /** The table lists only these maps, each with its description and size, and the count says so. */
        async listsOnly(maps) {
            const what = 'the maps listed';

            await expectText(names, maps.map(({ name }) => exactly(name)), what);
            for (const map of maps) {
                await expectText(rowOf(map.name).locator('td'), [map.name, map.description, sizeOf(map)], what);
            }
            await expectText(count, new RegExp(`^\\s*${maps.length} of \\d+ maps\\s*$`), what);
        },

        /** The table lists no map, says none matches, and the count is 0. */
        async listsNone() {
            const what = 'the maps listed';

            await expectText(rows, [/No maps found/], what);
            await expectText(count, /^\s*0 of \d+ maps\s*$/, what);
        },

        /** The chosen year, `plantingYear`, has no maps: the table says so, and the count is 0 of 0. */
        async listsNoneIn(plantingYear) {
            const what = `the maps listed for ${plantingYear}`;

            await expectText(rows, [`No maps in ${plantingYear}`], what);
            await expectText(count, /^\s*0 of 0 maps\s*$/, what);
        },

        /**
         * Once the maps are listed, every map is, sorted by name, ignoring
         * case: the count reads "N of N", for as many rows. Read once, after
         * the maps show, since a retrying check could pass on a list half
         * drawn.
         */
        async listsEveryMapByName(maps) {
            const what = 'the maps, sorted by name';

            for (const { name } of maps) {
                await expectVisible(rowOf(name), what);
            }
            const shown = await names.allTextContents();
            await expectText(count, new RegExp(`^\\s*${shown.length} of ${shown.length} maps\\s*$`), what);
            const lower = shown.map(name => name.trim().toLowerCase());
            const sorted = [...lower].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
            expectThat(lower.every((name, index) => name === sorted[index]),
                'the names in order, ignoring case', JSON.stringify(shown), what);
        },
    };
}

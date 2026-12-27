import { expectDisabled, expectHidden, expectText, expectVisible } from './assertions';
import { saveIsRejectedSaying } from './messages';
import { createRoutedPageDriver } from './routed-page-driver';
import { chooseOption } from './select';

/** The plants page, and its Add dialog, as Playwright sees them. */
export function createPlantsPageDriver(page) {
    const main = page.getByRole('main');
    const dialog = page.getByRole('dialog');
    const search = main.getByRole('textbox', { name: 'Search...' });
    const create = dialog.getByRole('button', { name: 'Create' });
    // The table lists every plant, unpaged, in a scrolling box
    const rows = main.getByRole('table').getByRole('row').filter({ has: page.getByRole('cell') });
    const rowOf = name => rows.filter({ has: page.getByRole('cell', { name, exact: true }) });
    // Under the table: "<shown> of <all> plants"
    const count = main.getByText(/^\d+ of \d+ plants$/);

    // The row's view and edit buttons are named "Open <plant>" and "Edit <plant>"
    async function clickButton(name, verb, what) {
        await search.fill(name);
        const row = rowOf(name);
        await expectVisible(row, what);
        await row.getByRole('button', { name: `${verb} ${name}`, exact: true }).click();
    }

    return {
        ...createRoutedPageDriver(page, {
            name: 'the plants page',
            path: 'dashboard/plants',
            marker: main => main.getByRole('heading', { level: 1, name: 'Manage Plants', exact: true }),
        }),

        async openAddDialog() {
            await main.getByRole('button', { name: 'Add', exact: true }).click();
            await expectVisible(dialog.getByText('Add Plant', { exact: true }), 'opening the Add Plant dialog');
        },

        /** With nothing entered, the Add Plant dialog withholds Create. */
        async withholdsCreateWithNothingEntered() {
            await expectDisabled(create, 'the Add Plant dialog, before anything is entered');
        },

        /** Clicks Create, and nothing more: a refused save keeps the dialog open. */
        async pressCreate() {
            await create.click();
        },

        /** Clicks it, and waits for the dialog to close, as a save that works does. */
        async create() {
            await this.pressCreate();
            await expectHidden(dialog, 'creating a plant');
        },

        /** Opens the Add dialog, and fills it in with `plant`'s details, without creating it. */
        async startAddingPlant({ friendlyName, categoryName, subcategoryName, lifespanType, harvesting, description }) {
            const select = name => dialog.getByRole('combobox', { name, exact: true });

            await this.openAddDialog();
            await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(friendlyName);
            await chooseOption(page, select('Category'), categoryName);
            await chooseOption(page, select('Subcategory'), subcategoryName);
            await chooseOption(page, select('Lifespan Type'), lifespanType);
            await chooseOption(page, select('Default Harvest Type'), harvesting.defaultHarvestType);
            await dialog.getByRole('textbox', { name: 'Description', exact: true }).fill(description);
        },

        /** Adds a plant through the Add dialog, with what it asks for, then waits for it to close. */
        async addPlant(plant) {
            await this.startAddingPlant(plant);
            await this.create();
        },

        /**
         * Searching for `text` shows the plant, with its category, subcategory
         * and default harvest type, and nothing else.
         */
        async findsPlantBy({ friendlyName, categoryName, subcategoryName, harvesting }, text) {
            const what = `searching the plants for "${text}"`;

            await search.fill(text);
            await expectText(rows.getByRole('cell'),
                [friendlyName, categoryName, subcategoryName, harvesting.defaultHarvestType, /.*/], what);
            await expectText(count, /^1 of \d+ plants$/, what);
        },

        /** Opens the plant's details page, by its row's magnifier. */
        async viewPlant({ friendlyName }) {
            await clickButton(friendlyName, 'Open', `viewing the plant ${friendlyName}`);
        },

        /** Opens the plant's edit page, by its row's pencil. */
        async editPlant({ friendlyName }) {
            await clickButton(friendlyName, 'Edit', `editing the plant ${friendlyName}`);
        },

        /** The dialog stays open, saying why the service refused the save, as does a toast. */
        async createIsRejectedSaying(message) {
            await saveIsRejectedSaying(page, message, 'the plants page, after the service refused a plant');
        },
    };
}

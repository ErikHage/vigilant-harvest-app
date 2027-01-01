import { createThroughDialog } from './add-planting-dialog';
import { expectCount, expectDisabled, expectHidden, expectText, expectVisible } from './assertions';
import { createRoutedPageDriver } from './routed-page-driver';

// What the Qty column shows: the seeds sown once started, the seedlings
// planted once planted, and nothing otherwise
const quantityOf = ({ status, numberSown, numberTransplanted }) => ({
    STARTED: String(numberSown), PLANTED: String(numberTransplanted),
})[status] ?? '';

/** The plantings page, for the chosen year, and its Add dialog, as Playwright sees them. */
export function createPlantingsPageDriver(page, callControl) {
    const main = page.getByRole('main');
    const dialog = page.getByRole('dialog');
    const search = main.getByRole('textbox', { name: 'Search...' });
    const create = dialog.getByRole('button', { name: 'Create' });
    const rows = main.getByRole('table').getByRole('row').filter({ has: page.getByRole('cell') });
    const rowOf = name => rows.filter({ has: page.getByRole('cell', { name, exact: true }) });
    // Under the table: "<shown> of <all> plantings"
    const count = main.getByText(/^\d+ of \d+ plantings$/);

    return {
        ...createRoutedPageDriver(page, {
            name: 'the plantings page',
            path: 'dashboard/plantings',
            marker: main => main.getByRole('heading', { level: 1, name: 'Manage Plantings', exact: true }),
        }),

        async openAddDialog() {
            await main.getByRole('button', { name: 'Add', exact: true }).click();
            await expectVisible(dialog.getByText('Add Planting', { exact: true }), 'opening the Add Planting dialog');
        },

        /** Clicks Create, and nothing more: a refused save keeps the dialog open. */
        async pressCreate() {
            await create.click();
        },

        /** Clicks it, and waits for the dialog to close, as a save that works does. */
        async create() {
            await this.pressCreate();
            await expectHidden(dialog, 'creating a planting');
        },

        /** Adds a planting through the Add dialog, with what it asks for, then waits for it to close. */
        async addPlanting(planting) {
            await this.openAddDialog();
            await createThroughDialog(page, planting);
        },

        /** With nothing entered, the Add Planting dialog withholds Create. */
        async withholdsCreateWithNothingEntered() {
            await expectDisabled(create, 'the Add Planting dialog, before anything is entered');
        },

        /**
         * Searching for the planting's name shows it, with its plant, quantity,
         * plot and status. A remainder's name holds its source's, so the search
         * may show that too.
         */
        async findsPlanting(planting) {
            const what = `searching the plantings for "${planting.name}"`;

            await search.fill(planting.name);
            await expectText(rowOf(planting.name).getByRole('cell'), [
                planting.name, planting.plantName, quantityOf(planting), planting.plotName ?? '', planting.status, /.*/,
            ], what);
            await expectText(count, /^\s*[1-9]\d* of \d+ plantings\s*$/, what);
        },

        /**
         * Searching for `name` shows nothing. The list must be loaded already:
         * check another planting is listed first.
         */
        async listsNoPlantingCalled(name) {
            await search.fill(name);
            await expectCount(rows, 0, `searching the plantings for "${name}"`);
        },

        /** Holds the service's answers for all the page loads, from now until `listsNoneWhileLoading`. */
        async holdLoads() {
            await callControl.hold('GET', /^\/(plants|plots|plantings)$/);
        },

        /**
         * With its loads held, the page lists no plantings: any there would be
         * left from the last load, and would stay, so this can't pass late.
         * Then lets the loads go.
         */
        async listsNoneWhileLoading() {
            await expectCount(rows, 0, 'the plantings listed, while the page loads');
            callControl.release();
        },

        /** Opens the planting's details page, by its row's magnifier, named "Open <planting>". */
        async viewPlanting({ name }) {
            const what = `viewing the planting ${name}`;

            await search.fill(name);
            await expectVisible(rowOf(name), what);
            await rowOf(name).getByRole('button', { name: `Open ${name}`, exact: true }).click();
        },
    };
}

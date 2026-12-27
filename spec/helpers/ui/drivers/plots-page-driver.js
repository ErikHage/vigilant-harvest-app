import { expectDisabled, expectHidden, expectText, expectVisible } from './assertions';
import { saveIsRejectedSaying } from './messages';
import { escaped } from './urls';
import { createRoutedPageDriver } from './routed-page-driver';
import { chooseOption } from './select';
import { status } from '../support/status-codes';

/** The plots page, and its add and edit dialog, as Playwright sees them. */
export function createPlotsPageDriver(page, callControl) {
    const main = page.getByRole('main');
    const dialog = page.getByRole('dialog');
    const search = main.getByRole('textbox', { name: 'Search...' });
    const create = dialog.getByRole('button', { name: 'Create' });
    // The table lists every plot, unpaged, in a scrolling box
    const rows = main.getByRole('table').getByRole('row').filter({ has: page.getByRole('cell') });
    const rowOf = name => rows.filter({ has: page.getByRole('cell', { name, exact: true }) });
    const editButtonOf = name => rowOf(name).getByRole('button', { name: `Edit ${name}`, exact: true });
    // Under the table: "<shown> of <all> plots"
    const count = main.getByText(/^\d+ of \d+ plots$/);

    // The same dialog adds and edits, titled for which
    async function fillIn(title, { friendlyName, lengthInInches, widthInInches, plotType }) {
        await expectVisible(dialog.getByText(title, { exact: true }), `the ${title} dialog`);
        await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(friendlyName);
        await dialog.getByRole('spinbutton', { name: 'Length (inches)' }).fill(String(lengthInInches));
        await dialog.getByRole('spinbutton', { name: 'Width (inches)' }).fill(String(widthInInches));
        await chooseOption(page, dialog.getByRole('combobox', { name: 'Plot Type' }), plotType);
    }

    return {
        ...createRoutedPageDriver(page, {
            name: 'the plots page',
            path: 'dashboard/plots',
            marker: main => main.getByText('Manage Plots', { exact: true }),
        }),

        async openAddDialog() {
            await main.getByRole('button', { name: 'Add', exact: true }).click();
            await expectVisible(dialog.getByText('Add Plot', { exact: true }), 'opening the Add Plot dialog');
        },

        /** Clicks Create, and nothing more: a refused save keeps the dialog open. */
        async pressCreate() {
            await create.click();
        },

        /** Clicks it, and waits for the dialog to close, as a save that works does. */
        async create() {
            await this.pressCreate();
            await expectHidden(dialog, 'creating a plot');
        },

        /** Adds a plot through the Add dialog, then waits for the dialog to close. */
        async addPlot(plot) {
            await this.openAddDialog();
            await fillIn('Add Plot', plot);
            await this.create();
        },

        /**
         * Opens the plot's Edit dialog by its row's pencil, the button "Edit
         * <name>", gives it `edited`'s details, and clicks Update.
         */
        async editPlot(formerName, edited) {
            const what = `editing the plot ${formerName}`;

            await search.fill(formerName);
            await expectVisible(rowOf(formerName), what);
            await editButtonOf(formerName).click();
            await fillIn('Edit Plot', edited);
            await dialog.getByRole('button', { name: 'Update' }).click();
            await expectHidden(dialog, what);
        },

        /**
         * As `editPlot`, but clicks Update and nothing more: a save the service
         * refuses keeps the dialog open.
         */
        async tryToEditPlot(formerName, edited) {
            await search.fill(formerName);
            await expectVisible(rowOf(formerName), `editing the plot ${formerName}`);
            await editButtonOf(formerName).click();
            await fillIn('Edit Plot', edited);
            await dialog.getByRole('button', { name: 'Update' }).click();
        },

        /**
         * From here on, the service's answer to every plot saved is made the
         * 409 it gives a size that doesn't fit the map `name`, in its words.
         */
        async refuseSavesAsNotFitting({ name }) {
            await callControl.fail('PUT', /^\/plots$/, status.conflict,
                `The new size does not fit the map "${name}": a plot overlaps another`);
        },

        /**
         * The service refused the plot's new size, which no longer fits the map
         * it's on (409): the dialog stays open, giving the service's reason,
         * which names the map and then the layout's problems, as does a
         * toast.
         */
        async editIsRejectedForNotFittingTheMap({ name }) {
            await saveIsRejectedSaying(page, new RegExp(`^The new size does not fit the map "${escaped(name)}": .+`),
                `resizing a plot on the map ${name}`);
        },

        /** With nothing entered, the Add Plot dialog withholds Create. */
        async withholdsCreateWithNothingEntered() {
            await expectDisabled(create, 'the Add Plot dialog, before anything is entered');
        },

        /**
         * The plot is listed, with its sizes, type and whether it's active, as
         * `Y` or `N`.
         */
        async listsPlot({ friendlyName, lengthInInches, widthInInches, plotType }, active) {
            const what = `listing the plot ${friendlyName}`;
            const row = rowOf(friendlyName);

            await search.fill(friendlyName);
            await expectVisible(row, what);
            await expectText(row.getByRole('cell'), [
                friendlyName, String(lengthInInches), String(widthInInches), plotType, active ? 'Y' : 'N', /.*/,
            ], what);
        },

        /** Searching for the plot's name shows it, and no other. */
        async findsPlot({ friendlyName }) {
            const what = `searching the plots for "${friendlyName}"`;

            await search.fill(friendlyName);
            await expectText(rows.getByRole('cell').first(), friendlyName, what);
            await expectText(count, /^\s*1 of \d+ plots\s*$/, what);
        },
    };
}

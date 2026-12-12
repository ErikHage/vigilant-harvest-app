import { expectCount, expectDisabled, expectHidden, expectText, expectThat, expectUrl, expectValue, expectVisible } from './assertions';
import { loadErrorSays, messageSays } from './messages';
import { chooseOption } from './select';
import { escaped, openPath, urlOf } from './urls';

const detailsUrl = new RegExp(`^${escaped(urlOf('dashboard/plantings/'))}[0-9a-f-]{36}/details$`);

// The dialogs show their date as `Date.toDateString()`, "Wed Jul 01 2026";
// the details tab as `YYYY-MM-DD`. Both are the browser's local day
function asDay(dateString) {
    const date = new Date(dateString);
    const pad = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A planting's details page, its action dialogs and its two tabs, as Playwright sees them. */
export function createPlantingDetailsPageDriver(page, pageErrors) {
    const main = page.getByRole('main');
    const dialog = page.getByRole('dialog');
    const confirm = dialog.getByRole('button', { name: 'Confirm' });
    // The card of actions: the id and status chip in its header, then a button each, the edit
    // lock and Update
    const actionsCard = main.locator('.fr-card').filter({ has: page.getByRole('button', { name: 'Update' }) });
    const statusChip = actionsCard.locator('.fr-chip');
    const field = name => main.getByRole('textbox', { name, exact: true });
    const numberField = name => main.getByRole('spinbutton', { name, exact: true });
    // A select's or autocomplete's chosen option is shown in its input's parent
    const chosenIn = (scope, name) => scope.getByRole('combobox', { name, exact: true }).locator('xpath=..');
    // Each date is a group: its label, its calendar button, and the date beside it
    const dateGroup = (scope, label) => scope.locator('.fr-field-group')
        .filter({ has: page.locator('label', { hasText: new RegExp(`^\\s*${label}\\s*$`) }) });
    const dateAfter = label => dateGroup(main, label).locator('p');
    const calendarAfter = label => dateGroup(main, label).getByRole('button');

    const shownTab = main.getByRole('tabpanel');
    const harvestsTab = shownTab;

    async function openHarvestsTab() {
        await main.getByRole('tab', { name: 'Harvests', exact: true }).click();
        await expectVisible(harvestsTab.getByRole('combobox', { name: 'Planting Year', exact: true }), 'opening the Harvests tab');
    }

    async function openAction(button, title) {
        await actionsCard.getByRole('button', { name: button, exact: true }).click();
        await expectVisible(dialog.getByText(title, { exact: true }), `opening ${title}`);
    }

    async function confirmAndClose(what) {
        await confirm.click();
        await expectHidden(dialog, what);
    }

    return {
        /** Opens the details page of a planting the service doesn't have. */
        async openUnknown(plantingId) {
            await openPath(page, `dashboard/plantings/${plantingId}/details`);
        },

        /** On the planting's details page: titled with its name, its status beneath. */
        async isShownFor({ name, status }) {
            const what = `showing the details of the planting ${name}`;

            await expectUrl(page, detailsUrl, what);
            await expectText(main.getByRole('heading', { level: 1 }), name, what);
            await expectText(statusChip, status, what);
        },

        /** The Details tab shows each of the planting's fields as the test made them. */
        async showsPlanting(planting) {
            const what = `the Details tab of the planting ${planting.name}`;
            const shown = value => (value === null || value === undefined ? '' : String(value));

            await main.getByRole('tab', { name: 'Details', exact: true }).click();
            await expectText(statusChip, planting.status, what);
            await expectValue(field('Name'), planting.name, what);
            await expectValue(field('source'), planting.seedSource, what);
            await expectValue(field('Lot#'), planting.lotNumber, what);
            await expectValue(field('Current Planting Year'), String(planting.plantingYear), what);
            // as the tab shows them: one year, or the first and last
            const years = planting.plantingYears;
            await expectValue(field('Planting Years'),
                years.length > 1 ? `${years[0]} - ${years[years.length - 1]}` : String(years[0]), what);
            await expectText(chosenIn(main, 'Select Plant'), planting.plantName, what);
            await expectValue(numberField('Transplant Lead Time (weeks)'), shown(planting.leadTimeWeeks), what);
            await expectText(dateAfter('Target Planting Date'), planting.targetPlantingDate ?? '--', what);
            await expectValue(numberField('Number Sown'), shown(planting.numberSown), what);
            await expectText(dateAfter('Date sown'), planting.sowDate ?? '--', what);
            await expectText(chosenIn(main, 'Plot'), planting.plotName ?? '', what);
            await expectValue(numberField('Number Planted'), shown(planting.numberTransplanted), what);
            await expectText(dateAfter('Date planted'), planting.transplantDate ?? '--', what);
        },

        /** The actions offered, by their buttons' names, in order. */
        async offersActions(names) {
            const buttons = actionsCard.getByRole('button').filter({ hasNotText: /^Update$/ });
            await expectText(buttons, names, 'the planting\'s actions');
        },

        /** Starts the planting with `numberSown`, on the day the dialog shows, which it returns. */
        async start(numberSown) {
            await openAction('Start', 'Start Planting');
            await dialog.getByRole('spinbutton', { name: 'Number Sown' }).fill(String(numberSown));
            const day = asDay(await dateGroup(dialog, 'Date sown').locator('p').textContent());
            await confirmAndClose('starting the planting');
            return day;
        },

        /**
         * Opens the Plant dialog, chooses the plot called `plotName` if there's
         * one, and types `numberTransplanted`, without confirming. Returns the
         * day the dialog shows.
         */
        async openPlantDialog(plotName, numberTransplanted) {
            await openAction('Plant', 'Plant Planting');
            if (plotName !== null) {
                await chooseOption(page, dialog.getByRole('combobox', { name: 'Select Plot' }), plotName);
            }
            await dialog.getByRole('spinbutton', { name: 'Number Transplanted' }).fill(String(numberTransplanted));
            return asDay(await dateGroup(dialog, 'Date planted').locator('p').textContent());
        },

        /** With no plot chosen, the Plant dialog withholds Confirm. */
        async withholdsConfirmWithNoPlot() {
            await expectDisabled(confirm, 'the Plant dialog, with no plot chosen');
        },

        /**
         * Opens the Split dialog, and adds a split for each of `splits`, a name
         * and a count, by its Add Split button. Doesn't confirm.
         */
        async openSplitDialog(splits) {
            await openAction('Split', 'Split Planting');
            for (const [index, { name, count }] of splits.entries()) {
                await dialog.getByRole('button', { name: 'Add Split', exact: true }).click();
                await dialog.getByRole('textbox', { name: 'Name', exact: true }).nth(index).fill(name);
                await dialog.getByRole('spinbutton', { name: 'Count', exact: true }).nth(index).fill(String(count));
            }
        },

        /** With no splits added, the Split dialog withholds Confirm. */
        async withholdsConfirmWithNoSplits() {
            await expectDisabled(confirm, 'the Split dialog, with no splits');
        },

        /** Clicks Confirm in the open dialog, and waits for it to close. */
        async confirm() {
            await confirmAndClose('confirming the dialog');
        },

        async retire() {
            await openAction('Retire', 'Retire Planting');
            await confirmAndClose('retiring the planting');
        },

        async delete() {
            await openAction('Delete', 'Delete Planting');
            await confirmAndClose('deleting the planting');
        },

        async comment(text) {
            await actionsCard.getByRole('button', { name: 'Comment', exact: true }).click();
            await dialog.getByRole('textbox').fill(text);
            await confirmAndClose('commenting on the planting');
        },

        /** Unlocks the form by its switch, types `name`, clicks Update, and waits for the page to say so. */
        async rename(name) {
            await expectDisabled(field('Name'), 'the Name field, before unlocking');
            await actionsCard.getByRole('checkbox').click();
            await field('Name').fill(name);
            await actionsCard.getByRole('button', { name: 'Update', exact: true }).click();
            await messageSays(page, 'planting updated successfully', 'updating the planting');
        },

        /** Chooses `plantingYear` in the Harvests tab's year select. */
        async chooseHarvestYear(plantingYear) {
            await openHarvestsTab();
            await chooseOption(page, harvestsTab.getByRole('combobox', { name: 'Planting Year', exact: true }),
                String(plantingYear));
        },

        /**
         * The Harvests tab has `plantingYear` chosen and shows exactly
         * `harvests`, each `{ on, quantity, type }`: a row a day, newest
         * first, and a chip a type, its total, largest first. With none, it
         * says so. As the app writes a quantity: with its type, but for the
         * unspecified type, which it leaves bare.
         */
        async harvestsShow(plantingYear, harvests) {
            const what = `the Harvests tab, on ${plantingYear}`;
            const quantityOf = (quantity, type) => (type && type !== 'unspecified' ? `${quantity} ${type}` : `${quantity}`);

            await openHarvestsTab();
            await expectText(chosenIn(harvestsTab, 'Planting Year'), String(plantingYear), what);
            if (harvests.length === 0) {
                // the message shows only once the year's search is back
                await expectVisible(harvestsTab.getByText(`No harvests in ${plantingYear}.`, { exact: true }), what);
                await expectCount(harvestsTab.getByRole('table'), 0, what);
                return;
            }

            const totals = {};
            for (const { quantity, type } of harvests) {
                totals[type] = (totals[type] ?? 0) + quantity;
            }
            // YYYY-MM-DD days sort as the days do
            const byDay = harvests.map(harvest => harvest.on).sort().reverse();
            const rows = byDay.flatMap(day => {
                const { quantity, type } = harvests.find(harvest => harvest.on === day);
                return [day, quantityOf(quantity, type)];
            });
            await expectText(harvestsTab.locator('tbody td'), rows, what);
            await expectText(harvestsTab.locator('.fr-chip'), Object.entries(totals)
                .sort(([, a], [, b]) => b - a)
                .map(([type, total]) => quantityOf(total, type)), what);
        },

        /**
         * The History tab has an update that sent the planting's `name`, first
         * of the fields sent. It showed `Updated: ` and them in JSON (B34).
         */
        async historyShowsRename({ name }) {
            const what = "the planting's History tab, after a rename";
            const entries = shownTab.locator('.fr-card');

            await main.getByRole('tab', { name: 'History', exact: true }).click();
            await expectVisible(entries.locator('p.multiline', {
                hasText: new RegExp(`^\\s*Updated: name "${escaped(name)}"`),
            }), what);
        },

        /**
         * The History tab shows an entry with the planting's status, and each of
         * `comments`. The first entry, its creation, says so with the name it
         * was created with. It showed the planting's fields as JSON, as the
         * service files them (B34).
         */
        async historyShows({ name, status }, comments) {
            const what = 'the planting\'s History tab';
            const entries = shownTab.locator('.fr-card');

            await main.getByRole('tab', { name: 'History', exact: true }).click();
            await expectText(entries.filter({ hasText: 'CREATED' }).first().locator('p.multiline'),
                `Created as "${name}"`, what);
            await expectVisible(entries.locator('.fr-chip', { hasText: new RegExp(`^\\s*${status}\\s*$`) }).first(), what);
            for (const comment of comments) {
                await expectVisible(entries.locator('p.multiline', { hasText: comment }), what);
            }
        },

        /**
         * With the form unlocked, the target date's picker opens on the
         * planting's date, so confirming it without picking keeps it.
         */
        async targetDatePickerKeepsTheDate({ name, targetPlantingDate }) {
            const what = `confirming ${name}'s target date picker without picking`;

            await actionsCard.getByRole('checkbox').click();
            await calendarAfter('Target Planting Date').click();
            await expectVisible(dialog.getByText('Set Target Planting Date', { exact: true }), what);
            await confirmAndClose(what);
            await expectText(dateAfter('Target Planting Date'), targetPlantingDate, what);
        },

        /**
         * For a planting the service doesn't have, the page says so, and
         * throws nothing. A throw would come as the load error is set, before
         * it renders, so the errors are read once it shows.
         */
        async saysAPlantingIsMissing(plantingId) {
            const what = `opening the unknown planting ${plantingId}`;

            await loadErrorSays(page, `error fetching planting by id: ${plantingId}`, what);
            const thrown = pageErrors.messages();
            expectThat(thrown.length === 0, 'no error thrown in the page', JSON.stringify(thrown), what);
        },
    };
}

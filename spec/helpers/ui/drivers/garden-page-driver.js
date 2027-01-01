import { expectCount, expectDisabled, expectEnabled, expectHidden, expectText, expectVisible } from './assertions';
import { createRoutedPageDriver } from './routed-page-driver';
import { pickDay } from './date-field';
import { dateString, dayOfShown } from './days';
import { chooseOption } from './select';

// A harvest's quantity as the page shows it: the number, then the type
const harvestShown = (quantity, harvestType) => `${quantity} ${harvestType}`;

/**
 * The garden page: a card per plot with planted plantings in the chosen
 * year, and the two dialogs that enter harvests, as Playwright sees them.
 */
export function createGardenPageDriver(page, callControl) {
    const main = page.getByRole('main');
    const dialog = page.getByRole('dialog');
    // The entry dialog may still be fading out as the confirm dialog opens
    const confirmDialog = dialog.filter({ has: page.getByText(/^Confirm Harvests \[/) });
    const confirm = confirmDialog.getByRole('button', { name: 'Confirm' });
    const plotCard = plotName => main.locator('.fr-card').filter({
        has: page.getByRole('heading', { level: 2, name: plotName, exact: true }),
    });
    // The entry dialog's date field
    const harvestDate = dialog.getByRole('textbox', { name: 'Harvest date', exact: true });
    const addHarvests = main.getByRole('button', { name: 'Add Harvests' });
    const save = dialog.getByRole('button', { name: 'Save' });
    const harvestRow = name => dialog.locator('.harvest-row', { hasText: name });

    // Opens Add Harvests, chooses the planting's plot, and types `typed` as its
    // quantity. Returns the harvest date the dialog shows
    async function typeQuantity({ plotName, name, harvestType }, typed, what, day) {
        await addHarvests.click();
        await expectVisible(dialog.getByText('Add Harvests', { exact: true }), what);
        if (day) {
            await pickDay(page, harvestDate, day, what);
        }
        // as the confirm dialog's title shows it
        const date = dateString(dayOfShown(await harvestDate.inputValue()));
        await chooseOption(page, dialog.getByRole('combobox', { name: 'Select Plot' }), plotName);
        const row = harvestRow(name);
        await expectText(row.getByRole('combobox', { name: 'Type', exact: true }).locator('xpath=..'), harvestType, what);
        await row.getByRole('spinbutton', { name: 'Quantity' }).fill(String(typed));
        return date;
    }

    return {
        ...createRoutedPageDriver(page, {
            name: 'the garden page',
            path: 'dashboard/garden',
            marker: main => main.getByRole('heading', { level: 1, name: 'Garden Overview', exact: true }),
        }),

        /**
         * The planting's plot has a card, which shows the planting, its plant,
         * how many were planted out, and what's been harvested, if anything.
         */
        async showsPlanting({ plotName, name, plantName, numberTransplanted, harvested, harvestType }) {
            const what = `the garden's card for ${plotName}`;
            const card = plotCard(plotName);

            await expectVisible(card, what);
            await expectText(card.locator('.planting-names'), [new RegExp(`${name}\\s*${plantName}`)], what);
            await expectText(card.locator('.leaf-chip'), [new RegExp(`^\\s*${numberTransplanted}\\s*\\S*\\s*$`)], what);
            if (harvested > 0) {
                await expectText(card.locator('.harvest-chips .fr-chip'),
                    [new RegExp(`^\\s*${harvestShown(harvested, harvestType)}\\s*\\S*\\s*$`)], what);
            } else {
                // One empty basket, and no quantity
                await expectCount(card.locator('.harvest-chips .fr-chip'), 1, what);
                await expectCount(card.locator('.harvest-chips .mdi-basket'), 1, what);
            }
        },

        /**
         * Enters `quantity` for the planting, in its plot, through Add Harvests,
         * with the type the dialog offers first, its plant's default, then
         * saves, and checks the confirm dialog shows it. Doesn't confirm.
         * Picks `day`, `YYYY-MM-DD`, from the date field's calendar first, if
         * given. Returns the harvest date the dialog shows, as `toDateString()`.
         */
        async enterHarvest(planting, quantity, day) {
            const { name, harvestType } = planting;
            const what = `entering a harvest of ${name}`;

            const date = await typeQuantity(planting, quantity, what, day);
            await save.click();
            await expectVisible(confirmDialog.getByText(`Confirm Harvests [${date}]`, { exact: true }), what);
            await expectText(confirmDialog.locator('.fr-chip'), [`+${harvestShown(quantity, harvestType)}`], what);
            return date;
        },

        /** Opens Add Harvests and types `typed` as the planting's quantity. Doesn't save. */
        async startHarvest(planting, typed) {
            await typeQuantity(planting, typed, `starting a harvest of ${planting.name}`);
        },

        /** The open Add Harvests dialog withholds Save, and says the planting's quantity has too many decimals. */
        async withholdsSaveForTooManyDecimals({ name }) {
            const what = `the Add Harvests dialog, with too many decimals for ${name}`;

            await expectDisabled(save, what);
            await expectVisible(harvestRow(name).getByText('Two decimals at most', { exact: true }), what);
        },

        /** Opens the page, with the service's answer for the plots held until `addHarvestsWaitsForTheLoad`. */
        async openWhileItLoads() {
            await callControl.hold('GET', /^\/plots$/);
            await this.open();
        },

        /** While the plots load, Add Harvests is withheld; once they're let go, it's offered. */
        async addHarvestsWaitsForTheLoad() {
            await expectDisabled(addHarvests, 'Add Harvests, while the garden loads');
            callControl.release();
            await expectEnabled(addHarvests, 'Add Harvests, once the garden has loaded');
        },

        /** Confirms the harvests, and waits for the dialog to close. */
        async confirmHarvests() {
            await confirm.click();
            await expectHidden(confirmDialog, 'confirming the harvests');
        },

        /** Confirms the harvests, with the service's answer held until `confirmAgainAndLetTheSaveGo`. */
        async confirmWhileTheSaveIsHeld() {
            await callControl.hold('PUT', /^\/harvests$/);
            await confirm.click();
        },

        /** While the save is held, the confirm dialog withholds Confirm. */
        async withholdsConfirmWhileSaving() {
            await expectDisabled(confirm, 'the confirm dialog, while the harvests are saving');
        },

        /**
         * Presses Confirm again, then lets the held save go, and waits for the
         * dialog to close. Confirm is disabled, so the press is forced: it
         * stands for a person's click on a button that takes none.
         */
        async confirmAgainAndLetTheSaveGo() {
            await confirm.click({ force: true });
            callControl.release();
            await expectHidden(confirmDialog, 'confirming the harvests again');
        },

        /** The planting's harvest shows what was entered, saved once. */
        async harvestFiledOnce({ plotName, harvested, harvestType }) {
            await expectText(plotCard(plotName).locator('.harvest-chips .fr-chip'),
                [new RegExp(`^\\s*${harvestShown(harvested, harvestType)}\\s*\\S*\\s*$`)],
                'the harvest, after Confirm was pressed twice');
        },
    };
}

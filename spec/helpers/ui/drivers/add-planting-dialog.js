import { expectHidden } from './assertions';
import { chooseOption } from './select';

/** Fills in the open Add Planting dialog, clicks Create, and waits for it to close, as a save that works does. */
export async function createThroughDialog(page, { name, plantName, leadTimeWeeks, seedSource, lotNumber }) {
    const dialog = page.getByRole('dialog');

    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
    await chooseOption(page, dialog.getByRole('combobox', { name: 'Select Plant', exact: true }), plantName);
    await dialog.getByRole('spinbutton', { name: 'Indoor Sow Lead Time (weeks)' }).fill(String(leadTimeWeeks));
    await dialog.getByRole('textbox', { name: 'Seed Source', exact: true }).fill(seedSource);
    await dialog.getByRole('textbox', { name: 'Lot#', exact: true }).fill(lotNumber);
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expectHidden(dialog, 'creating a planting');
}

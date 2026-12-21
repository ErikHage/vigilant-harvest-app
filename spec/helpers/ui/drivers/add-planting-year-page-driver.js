import {
    expectChecked, expectDisabled, expectEnabled, expectHidden, expectText, expectThat, expectValue, expectVisible,
} from './assertions';
import { openCalendar } from './date-field';
import { dayOfShown } from './days';
import { feetAndInches } from './lengths';
import { createRoutedPageDriver } from './routed-page-driver';

/**
 * The page that adds a planting year, its two date fields, and its two lists,
 * as Playwright sees them: the maps to copy, then the plantings to carry
 * forward, each in its own card, with its own Select all.
 */
const sizeOf = (length, width) => `${feetAndInches(length)} × ${feetAndInches(width)}`;

/** That `upper` ends above where `lower` starts, both on show. */
async function expectAbove(upper, lower, what) {
    const [top, bottom] = [await upper.boundingBox(), await lower.boundingBox()];
    expectThat(top !== null && bottom !== null && top.y + top.height <= bottom.y,
        `${upper} above ${lower}`, JSON.stringify({ upper: top, lower: bottom }), what);
}

export function createAddPlantingYearPageDriver(page) {
    const main = page.getByRole('main');
    const create = main.getByRole('button', { name: 'Create New Planting Year' });
    // the years' fields are read-only; a date's field opens its calendar
    const field = label => main.getByRole('textbox', { name: label, exact: true });
    const plantingsCard = main.locator('.plantings-to-carry');
    const carried = plantingsCard.getByRole('table').getByRole('row');
    const carryForward = name => plantingsCard.getByRole('checkbox', { name: `Carry forward ${name}`, exact: true });
    const selectAll = plantingsCard.getByRole('button', { name: 'Select all', exact: true });
    const deselectAll = plantingsCard.getByRole('button', { name: 'Deselect all', exact: true });
    const mapsCard = main.locator('.maps-to-copy');
    const mapRows = mapsCard.getByRole('table').locator('tbody tr');
    const copyMap = name => mapsCard.getByRole('checkbox', { name: `Copy ${name}`, exact: true });
    const selectAllMaps = mapsCard.getByRole('button', { name: 'Select all', exact: true });
    const deselectAllMaps = mapsCard.getByRole('button', { name: 'Deselect all', exact: true });
    // the calendars are dialogs too, but never open with this one
    const noCarryForward = page.getByRole('dialog').filter({ hasText: 'Carry nothing forward?' });
    const confirmation = noCarryForward.getByRole('textbox', { name: 'Confirmation' });
    const createWithoutPlantings = noCarryForward.getByRole('button', { name: 'Create without plantings' });
    const PHRASE = 'carry nothing forward';

    return {
        ...createRoutedPageDriver(page, {
            name: 'the add planting year page',
            path: 'dashboard/planting-years/add',
            marker: main => main.getByRole('heading', { level: 1, name: 'Add Planting Year', exact: true }),
        }),

        /** The year it carries forward from, and the year it will add; neither can be changed. */
        async proposes(previous, next) {
            const what = 'the years the add page proposes';

            await expectValue(field('Previous Planting Year'), String(previous), what);
            await expectValue(field('New Planting Year'), String(next), what);
        },

        /**
         * Lists these plantings, by name, to carry forward, under its heading,
         * which says they're the planted ones. It said "not retired" (B17).
         */
        async carriesForward(names) {
            const what = 'the plantings the add page carries forward';

            await expectVisible(main.getByText('Plantings to carry forward (planted)', { exact: true }), what);
            // the first cell is the checkbox
            await expectText(carried.locator('td:nth-child(2)'), names, what);
        },

        /** None of these plantings, by name, is selected, and the count says so. */
        async selectsNone(names) {
            const what = 'the plantings the add page selects at first';

            for (const name of names) {
                await expectChecked(carryForward(name), false, what);
            }
            await expectVisible(main.getByText(`0 of ${names.length} selected`, { exact: true }), what);
            await expectVisible(selectAll, what);
        },

        /**
         * Above the plantings, lists `maps`, by name, to copy, each with its
         * size, in the order given. Every one is selected at first, and the
         * count says so: keeping last year's layout is the usual case.
         */
        async offersToCopy(maps) {
            const what = 'the maps the add page offers to copy';

            await expectVisible(mapsCard.getByText('Maps to copy', { exact: true }), what);
            await expectAbove(mapsCard, plantingsCard, what);
            // the first cell is the checkbox
            await expectText(mapRows.locator('td:nth-child(2)'), maps.map(map => map.name), what);
            await expectText(mapRows.locator('td:nth-child(3)'), maps.map(map => sizeOf(map.lengthInInches, map.widthInInches)), what);
            for (const { name } of maps) {
                await expectChecked(copyMap(name), true, what);
            }
            await expectVisible(mapsCard.getByText(`${maps.length} of ${maps.length} selected`, { exact: true }), what);
            await expectVisible(deselectAllMaps, what);
        },

        /** Says the year before, `plantingYear`, has no maps to copy. */
        async offersNoMapsFrom(plantingYear) {
            await expectText(mapRows, `No maps in ${plantingYear}`, 'the maps the add page offers to copy');
        },

        async deselectMap(name) {
            await copyMap(name).uncheck();
            await expectChecked(copyMap(name), false, `deselecting the map "${name}"`);
        },

        /** Deselects every map, with the button that then offers to select them all. */
        async deselectAllMaps() {
            await deselectAllMaps.click();
            await expectVisible(selectAllMaps, 'deselecting every map to copy');
        },

        /** Selects every planting, with the button that then offers to deselect them all. */
        async selectAll() {
            await selectAll.click();
            await expectVisible(deselectAll, 'selecting every planting to carry forward');
        },

        async select(name) {
            await carryForward(name).check();
            await expectChecked(carryForward(name), true, `selecting "${name}" to carry forward`);
        },

        async deselect(name) {
            await carryForward(name).uncheck();
            await expectChecked(carryForward(name), false, `deselecting "${name}"`);
        },

        /** After Create with nothing selected: a dialog warns that nothing will be carried into `plantingYear`. */
        async asksToConfirmCarryingNothing(plantingYear) {
            const what = 'creating a year with nothing selected to carry forward';

            await expectVisible(noCarryForward, what);
            await expectVisible(noCarryForward.getByText(
                `No plantings will be carried into ${plantingYear}. Perennials planted in earlier years won't appear in it.`,
                { exact: true }
            ), what);
            await expectVisible(noCarryForward.getByText(`Type ${PHRASE} to create the year anyway.`, { exact: true }), what);
        },

        /** Its Create stays off until the phrase is typed exactly: not in another case, nor with a space. */
        async confirmationNeedsTheExactPhrase() {
            const what = 'the confirmation to carry nothing forward';

            await expectDisabled(createWithoutPlantings, `${what}, with nothing typed`);
            for (const typed of ['Carry Nothing Forward', `${PHRASE} `]) {
                await confirmation.fill(typed);
                await expectDisabled(createWithoutPlantings, `${what}, with "${typed}" typed`);
            }
            await confirmation.fill(PHRASE);
            await expectEnabled(createWithoutPlantings, `${what}, with the phrase typed`);
        },

        async confirmCarryingNothing() {
            await confirmation.fill(PHRASE);
            await createWithoutPlantings.click();
            await expectHidden(noCarryForward, 'confirming to carry nothing forward');
        },

        /**
         * Picks a date from the calendar the `label` field opens, by its day,
         * in the month the calendar opens on. Each day's button is
         * `<field id>-day-<YYYY-MM-DD>`; a calendar may show a few days of
         * the months either side too, so pick a day from 8 to 21, which only
         * the month itself shows.
         */
        async pickDate(label, day) {
            const what = `picking the ${label}`;

            const calendar = await openCalendar(page, field(label), what);
            await calendar.locator(`[id$="-${String(day).padStart(2, '0')}"][id*="-day-"]`).click();
            await expectHidden(calendar, what);
        },

        /** The date picked in `label`, `YYYY-MM-DD`, once one is. The field shows it as "May 10, 2027". */
        async dateShown(label) {
            await expectValue(field(label), /^\w{3} \d{1,2}, \d{4}$/, `the ${label} picked`);
            return dayOfShown(await field(label).inputValue());
        },

        /** With no dates picked, the add page withholds Create. */
        async withholdsCreateWithNoDates() {
            await expectDisabled(create, 'the add page, with no dates picked');
        },

        async create() {
            await create.click();
        },
    };
}

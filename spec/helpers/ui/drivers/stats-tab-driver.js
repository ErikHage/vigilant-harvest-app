import { expectCount, expectText, expectValue } from './assertions';
import { dateString } from './days';
import { chooseOption } from './select';

// A quantity as the card shows it: the number, then the type, but for an
// unspecified type, the number alone
const quantityShown = (quantity, harvestType) => (harvestType === 'unspecified' ? `${quantity}` : `${quantity} ${harvestType}`);

// The card's rows, by heading, and what each shows of a column
const cardRows = [
    ['First Harvest', ({ first }) => dateString(first)],
    ['Last Harvest', ({ last }) => dateString(last)],
    ['Total Harvested', ({ type, total }) => quantityShown(total, type)],
    ['Average Harvest per Day', ({ type, average }) => quantityShown(average, type)],
];

const kinds = {
    planting: {
        name: 'the plantings tab',
        select: 'Select Planting to View',
        // The select names a planting with its plot and plant
        option: ({ name, plotName, plantName }) => `${name} | ${plotName} | ${plantName}`,
        // The card's heading, then its lines: plant and plot
        heading: ({ name }) => name,
        lines: ({ plantName, plotName }) => [plantName, plotName],
    },
    plant: {
        name: 'the plants tab',
        select: 'Select Plant to View',
        option: ({ friendlyName }) => friendlyName,
        heading: ({ friendlyName }) => friendlyName,
        lines: () => [],
    },
};

/**
 * A tab of the stats page, `kind` being `planting` or `plant`: a select of
 * each one with stats, and a card for the one chosen, a column per harvest
 * type. Both
 * tabs are in the page's tab panel, the one not shown hidden, so this looks
 * only in the shown one, and the stats page's driver shows it.
 */
export function createStatsTabDriver(page, kind) {
    const { name, select, option, heading, lines } = kinds[kind];
    // A tab's content has no role: found by its class, in the panel, as the
    // one with this tab's select, which a role finds only when it is shown
    const combobox = page.getByRole('main').getByRole('tabpanel').getByRole('combobox', { name: select });
    const shownTab = page.getByRole('main').getByRole('tabpanel').locator('.stats-tab')
        .filter({ has: page.getByRole('combobox', { name: select }) });
    const statsCard = shownTab.locator('.stats-card');

    return {
        /** Chooses the planting or plant, `chosen` as the world has it, in the select. */
        async choose(chosen) {
            await chooseOption(page, combobox, option(chosen));
        },

        /**
         * The select shows `chosen`, and one card, for it, with its names, and
         * a column per harvest type, in the order of `columns`: each its
         * `type`, its `first` and `last` harvest days, `YYYY-MM-DD`, its
         * `total`, and the `average` a day as the page writes it.
         */
        async showsStats(chosen, columns) {
            const what = `the stats on ${name}`;

            await expectText(combobox.locator('xpath=..'), option(chosen), what);
            await expectCount(statsCard, 1, what);
            await expectText(statsCard.locator('h3'), heading(chosen), what);
            await expectText(statsCard.locator('.card-lines p'), lines(chosen), what);
            // The header row: a blank corner, then each column's type
            await expectText(statsCard.locator('thead th'), ['', ...columns.map(({ type }) => type)], what);
            await expectText(statsCard.locator('tbody th'), cardRows.map(([heading]) => heading), what);
            for (const [index, [heading, shown]] of cardRows.entries()) {
                await expectText(statsCard.locator('tbody tr').nth(index).locator('td'), columns.map(shown),
                    `${what}, ${heading}`);
            }
        },

        /** Nothing is chosen, and the tab says so. */
        async showsNothingChosen() {
            const what = `${name}, with nothing chosen`;

            await expectValue(combobox, '', what);
            await expectCount(statsCard, 0, what);
            await expectText(shownTab.getByText('No stats selected.'), 'No stats selected.', what);
        },
    };
}

import { expectEventually, expectText, expectThat, expectUrl } from './assertions';
import { shortDate } from './planting-years-page-driver';
import { escaped, urlOf } from './urls';
import { serviceUrl } from '../setup/config';
import { status } from '../support/status-codes';

// Calls by their full paths, as service-calls.js records them
const servicePath = escaped(new URL(serviceUrl).pathname);
const yearsCallPath = new RegExp(`^${servicePath}/planting-years$`);
const plantingsCallPath = new RegExp(`^${servicePath}/plantings$`);

const statuses = ['CREATED', 'STARTED', 'PLANTED', 'RETIRED'];

/** A planting year's details page, as Playwright sees it. It is titled only once the year loads. */
export function createPlantingYearDetailsPageDriver(page, serviceCalls, callControl) {
    const main = page.getByRole('main');
    const title = main.getByRole('heading', { level: 1 });
    // Both dates are in the Key Dates card, each beside its label
    const keyDates = main.locator('.fr-card', {
        has: page.getByRole('heading', { level: 2, name: 'Key Dates', exact: true }),
    });
    const lastFrost = keyDates.locator('.last-frost');
    const targetPlanting = keyDates.locator('.target-planting');
    const counts = main.locator('.status-row');
    const carried = main.locator('.fr-card.carried-card');
    const carriedRows = carried.locator('.carried-row');

    return {
        /** At the year's URL, titled with the year. */
        async isShownFor({ plantingYear }) {
            const what = `showing the planting year ${plantingYear}`;

            await expectUrl(page, urlOf(`dashboard/planting-years/${plantingYear}`), what);
            await expectText(title, `Planting Year ${plantingYear}`, what);
        },

        /**
         * Its two dates, as `MMM D`, and how many of its plantings have each
         * status: `byStatus` maps a status to a count, and any left out is 0.
         */
        async showsYear({ plantingYear, lastFrostDate, targetPlantingDate }, byStatus) {
            const what = `the details of the planting year ${plantingYear}`;

            await expectText(lastFrost, shortDate(lastFrostDate), what);
            await expectText(targetPlanting, shortDate(targetPlantingDate), what);
            await expectText(counts.locator('.count'), statuses.map(each => String(byStatus[each] ?? 0)), what);
        },

        /** Its carried-forward list names these plantings, and no others, each since `since`. */
        async listsCarriedForward(names, since) {
            const what = 'the plantings carried forward into the year';

            await expectText(carriedRows.locator('.planting-name'), names, what);
            await expectText(carriedRows.locator('.since'), names.map(() => String(since)), what);
        },

        /** Its carried-forward list says nothing was carried into `plantingYear`. */
        async listsNothingCarriedForward(plantingYear) {
            const what = 'the plantings carried forward into the year';

            await expectText(carried.locator('.none-carried'), `Nothing was carried forward into ${plantingYear}.`, what);
            await expectText(carriedRows, [], what);
        },

        /**
         * While the year's own details are held, the page shows no year, not
         * `last`, the one viewed before. That's read once, when the page's
         * other call, for the plantings, has been answered since the years
         * list was. Then lets the details go, and the page shows `year`.
         */
        async showsNoYearWhileLoading(year, last) {
            const what = `opening the planting year ${year.plantingYear}, after ${last.plantingYear}`;

            await expectUrl(page, urlOf(`dashboard/planting-years/${year.plantingYear}`), what);
            await expectEventually(() => serviceCalls.wereAnsweredAfter(
                { method: 'GET', path: yearsCallPath, status: status.ok },
                { method: 'GET', path: plantingsCallPath, status: status.ok },
            ), 'the page to have loaded the plantings', what);
            const titles = await main.getByRole('heading').allTextContents();
            expectThat(!titles.some(text => /Planting Year/.test(text)), 'no year shown while its details load',
                JSON.stringify(titles), what);
            callControl.release();
            await expectText(title, `Planting Year ${year.plantingYear}`, what);
        },
    };
}

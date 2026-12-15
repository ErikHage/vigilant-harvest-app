import { expectDisabled, expectEnabled, expectEventually, expectText } from './assertions';
import { escaped } from './urls';

const exactly = text => new RegExp(`^\\s*${escaped(text)}\\s*$`);

/**
 * The day timeline, on the harvests page, the journal and the activity log:
 * the days with records, newest first, with `...` between days apart, and
 * the chosen day under a heading between Older and Newer. One to a page.
 *
 * It is FrDiary: its days are the list items of the list named Days, a gap
 * is a `...` item, and the day shown is the one marked `aria-current`. The
 * day's heading is in `.fr-diary__page`.
 */
export function createDayTimelineDriver(page) {
    const main = page.getByRole('main');
    const rows = main.getByRole('list', { name: 'Days', exact: true }).getByRole('listitem');
    const heading = main.locator('.fr-diary__page').getByRole('heading', { level: 2 });

    return {
        /** The timeline lists these, in order: days, `YYYY-MM-DD`, and `...` where it marks a gap. */
        async listsDays(days) {
            await expectText(rows, days, 'the timeline');
        },

        /** The timeline lists these days, `YYYY-MM-DD`, in order, leaving out its gaps. */
        async listsDaysLeavingOutGaps(days) {
            await expectText(rows.filter({ hasNotText: exactly('...') }), days, 'the timeline, without its gaps');
        },

        /** `day`, `YYYY-MM-DD`, is the one chosen in the timeline, and the one shown. */
        async showsDay(day) {
            const what = `the timeline, showing ${day}`;

            await expectText(rows.and(main.locator('[aria-current="true"]')), day, what);
            await expectText(heading, day, what);
        },

        async chooseDay(day) {
            await rows.filter({ hasText: exactly(day) }).click();
        },

        /** Older and Newer, each offered or not. */
        async offersOlderAndNewer(older, newer) {
            const what = 'the timeline\'s Older and Newer';

            await (older ? expectEnabled : expectDisabled)(main.getByRole('button', { name: 'Older' }), what);
            await (newer ? expectEnabled : expectDisabled)(main.getByRole('button', { name: 'Newer' }), what);
        },

        /**
         * The list of days is taller inside than its box, so it scrolls, and
         * the document is no taller than the window. FrDiary's `fill` sizes
         * itself after it mounts, so both are waited for.
         */
        async scrollsDaysWithinPage() {
            const what = 'the timeline, with more days than fit the window';
            const list = main.getByRole('list', { name: 'Days', exact: true });

            await expectEventually(
                () => list.evaluate(el => el.scrollHeight > el.clientHeight),
                'the list of days to scroll in its own column',
                what,
            );
            await expectEventually(
                () => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight),
                'the page to fit the window, not to scroll',
                what,
            );
        },

        async older() {
            await main.getByRole('button', { name: 'Older' }).click();
        },

        async newer() {
            await main.getByRole('button', { name: 'Newer' }).click();
        },
    };
}

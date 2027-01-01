# UI tests

Playwright tests that drive the app in a real browser, against a running app, vigilant-harvest-service and feral-authentication-service. Specs read as prose: they call page objects with `"name: value"` strings, and drivers underneath own every locator and assertion.

## Rules

1. **Specs are prose.** A spec's only import is `ui-test`. Its steps take `"name: value"` strings and nothing else.
2. **Assertions and locators live in the drivers.** Page and component objects have neither.
3. **Only `drivers/assertions.js` imports `expect`. Only `support/service-client.js` calls `fetch`.** The browser makes the app's own calls.
4. **Nothing imports from `src/`.** A driver re-states any rule it checks, and `support/status-codes.js` re-declares the codes, so a change in the app breaks a test instead of silently agreeing with it.
5. **The database is shared, holds real dev data, and is never reset.** A test asserts only on what it named, and never relies on another test's data. Tests run one at a time by default, but must also pass with `--workers` above 1.

## Running them

```bash
../start-vigilant-harvest.sh   # the suite never starts anything itself; the services need MySQL
npm run test:ui
../stop-vigilant-harvest.sh
```

Before each commit, also run `npx playwright test --workers=4 --repeat-each=3`: races that one worker never shows turn up there.

The suite signs on as `vigilant-test-gardener`, the local-only user vigilant-harvest-service's acceptance suite logs in as (that suite's README says how to create it). Copy `spec/helpers/ui/.env.ui.example` to `spec/helpers/ui/.env.ui` (gitignored), and fill in `UI_GARDENER_PASSWORD`; the service's `test/acceptance/.env.acceptance` has the same one. The specs of one user signing on over another's sign-in need a second local-only user, `vigilant-test-gardener2`, made and granted the application the same way: fill in `UI_GARDENER2_PASSWORD`. Never use a real user's account: one that also exists on the live services would let a misdirected run sign on there.

Any value can also be set from the shell, which wins over the file:
- `UI_APP_URL` (default `http://localhost:5174/apps/vigilant-harvest/`)
- `UI_SERVICE_URL` (default `http://localhost:8002/api/vigilant-harvest-service/v0`)
- `UI_AUTH_SERVICE_URL` (default `http://localhost:8003/api/feral-authentication-service/v0`)
- `UI_AUTH_APP_URL` (default `http://localhost:5173/auth/`): feral's app, for the specs that sign on through its login page, or are sent there to sign on
- `UI_APPLICATION_ID` (default: the app's own `VITE_APPLICATION_ID`)
- `UI_PORTAL_APPLICATION_ID` (default: feral's own application, which its portal logs in to; the users need a grant to it)

A preflight runs before any test. It checks that both services answer, that the two gardeners can log in and are two users, that the first can read the garden with feral's token, and that the app answers. Then it signs on through the page and checks where the app's calls went, and that the browser could read the answers (a CORS refusal hides them). If any of that fails, it stops with one message naming the fix.

### Safety: local services only

The suite adds and deletes garden data. It must never run against the live services. Signing on as a local-only user means a stray run fails at login, and three guards stop it before then:

1. **Local URLs only.** `setup/config.js` refuses any `UI_*_URL` whose host isn't `localhost`, `127.0.0.1` or `[::1]`.
2. **The preflight checks where the app signs on and reads the garden.** The app in the browser calls whichever services it was built with, not the ones in the config. A production build (`vite build`, `vite preview`, `npm run serve`) reads `.env.production`, which names the live ones. So the preflight signs on through the page and stops the run unless the token went to `UI_AUTH_SERVICE_URL` and the dashboard read from `UI_SERVICE_URL`.
3. **Every browser context reaches only the local app, services and feral's app.** `support/network-guard.js` aborts any other request before it leaves the machine, and fails the test that made it, naming the request. Google Fonts requests are answered empty. `ui-test.js` applies the guard to each test's context.

Run the suite against the dev server, as `../start-vigilant-harvest.sh` starts it. feral-authentication's UI suite once wrote test data to the live service from `vite preview`; these guards come from there.

Failures save a screenshot and a trace under `test-results/`. Open a trace with `npx playwright show-trace <path>/trace.zip`, or the HTML report with `npx playwright show-report`. Both folders are gitignored, and the dev server ignores them, so writing them doesn't reload a page under test.

## How it hangs together

```
spec/ui/**/*.spec.js             what the app should do, in "name: value" strings
   |
helpers/ui/ui-test.js            the one import: Playwright's test, with a fixture per page object
   |
helpers/ui/pages/*.js            a page and the actions on it; parses the strings and delegates
helpers/ui/components/*.js       reusable parts of a page, exposed as page properties
   |
helpers/ui/drivers/*-driver.js   locators and every assertion, as typed methods
   |
helpers/ui/drivers/assertions.js the only importer of expect
```

- `helpers/ui/world.js` holds what a spec has named, shared by every page object in a test, and the drivers.
- `helpers/ui/params.js` holds shared parameter declarations.
- `helpers/ui/setup/` holds the config and the preflight.
- `helpers/ui/support/service-client.js` is the only place that calls `fetch`: the preflight, signing on, arranging and cleanup use it. `support/sessions.js` wraps a call in a session of its own, and ends it after.
- Steps are parsed with [`@feral-auth/ts-simple-dsl`](https://github.com/ErikHage/ts-simple-dsl).

**Every page has `open`, `reload`, `checkIsShown`, `checkIsShownAfterReload` and `checkTitleIsReadable`.** `pages/routed-page.js` supplies them; the last is for pages with an `FrPageTitle`, which the login page has not. Every page has `appBar`, `breadcrumbs` and `nav`, FrAppShell's toolbar, the trail in it, and its side drawer once someone is signed on. `appBar.logOut()` presses Logout in the user's menu. `breadcrumbs.goTo('crumb: Plants')` follows a crumb; its checks read the trail (`checkLeadsToPage`, `checkLeadsToPlant`), and `checkAreAbsent` that a phone has none, the planting year having the toolbar. Vuetify disables the last crumb, even a link. `nav` is the drawer: `nav.goTo('page: stats')` follows the link, opening the drawer first with the app bar's Menu on a phone. On a desktop, `collapseToRail()` and `expand()` press the drawer's own Collapse navigation and Expand navigation buttons, and `checkIsRail()` and `checkIsExpanded()` say which it is. Signed out, `nav.checkIsAbsent()` finds no drawer. Dashboard comes first, then the links under headings (Planning, Garden, Recordkeeping, Config). A rail is told apart by what it shows (separators in place of the headings, in a narrow drawer). `drivers/routed-page-driver.js` checks a page by its URL and by something only that page shows; for the dashboard's pages, their title.

Maps are per planting year: the maps page lists the chosen year's, and makes a new map in it. So a maps spec names a year and chooses it on the dashboard (`garden.hasPlantingYear('year: this')`, `dashboardPage.chooseYear('year: this')`), and every map is in a year the test named: `garden.hasMap('map: back', 'year: this')`, `mapsPage.createMap('map: side', 'year: this')`. A plot on a map keeps the size it was placed at, as the service keeps it; the service gives a plot's new size only to the latest year's map, and a test can't be sure its year is the latest while other workers add theirs. So a test that resizes a placed plot checks an earlier year's map, one with a year the test named after it, and the plots page's refusal of a size that won't fit is faked (`plotsPage.refuseSavesAsNotFitting('map: back')`). Adding a year copies the maps left selected: `addPlantingYearPage.addYear(..., 'copying: back')` says which, and names the copy of `back` into `next` as `back-next`.

A map's page is the one dashboard page without the routed pages' steps: its address holds the service's id for the map, which a test never sees, so `mapsPage.openMap('map: back')` opens it, and `mapDetailsPage.openUnknown()` opens one that doesn't exist. `garden.hasMap` places plots the test named on a map as a repeating group (`'plot: bed', 'x: 24', 'y: 36', 'rotated: yes'`), and `garden.hasPlot('plot: old', 'active: no')` makes an inactive plot. A map's edit page is opened the same way, by `mapDetailsPage.edit()`. Its layout steps name the map and the plot (`mapEditPage.movePlot('map: back', 'plot: bed', 'x: 0', 'y: 120')`), and each change is remembered as the map's from the step on, so a test saves before it checks the map. `mapDetailsPage.deleteMap('map: back')` deletes a map through its confirmation, and `cancelDeletingMap` cancels it; both check that the confirmation names the map and says its plots are kept. Both map pages expose the drawing's grid as `grid`: `grid.choose('spacing: 5 ft')` picks a spacing (or `auto`), and `grid.checkShows('spacing: 5 ft')` checks the key and the lines. A spec names the spacing it expects for its map, rather than the suite working out the default.

Every dashboard page has its own page object and driver. Until each had steps of its own, the pages that were only reached and recognised shared one-liners in `pages/dashboard-pages.js` and `drivers/dashboard-pages-drivers.js`; the activity schedules page was the last, in 2.8, and the files went with it.

**A page with an id in its URL has no `open`.** It's reached the way a person reaches it, from its list: `plantsPage.viewPlant('plant: sungold')` or `editPlant(...)`. The next step checks where that landed, for that thing: `plantDetailsPage.checkIsShownFor('plant: sungold')`.

**What the app says after an action is a toast; a load that failed stays on the page.** Toasts show one at a time, each for three seconds, so one can wait behind others: `drivers/messages.js` finds a toast by its `status` role and its text, and waits up to 15 seconds for it. The pointer resting on a toast keeps it there, so no driver leaves the pointer at the bottom of the window. A failed load is an FrAlert on the page until a load succeeds, found by its `fr-alert` class: each form field has an empty `alert` of its own.

**Phones.** A spec that needs the phone layout sets a narrow viewport (`test.use({ viewport: { width: 390, height: 844 } })`), below Vuetify's md breakpoint. The drivers read the viewport to know which layout they're in.

**The app opens on the nearest year that exists.** `dashboardPage.rememberTheYearAfter('year: spring')` leaves the browser remembering a year that doesn't, as a new browser would in January, for the next page opened by its URL to fall back from.

**`garden` isn't a page.** It arranges, through the API, what a test needs but isn't about: `garden.hasPlot('plot: bed')`, `garden.hasPlantingYear('year: spring')`. What a test *is* about is made through the page: `plotsPage.addPlot('plot: bed')`. A plant needs a subcategory, and a subcategory a category, so a plant's test arranges all three:

```js
await garden.hasCategory('category: tomatoes');
await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
await garden.hasPlant('plant: sungold', 'subcategory: cherry', 'tags: Cold Tolerant, Heirloom', 'schedule: feeding');
```

`hasPlant` makes up every field; its `tags` and `schedule` (each a schedule from `garden.hasSchedule`) are optional.

A planting needs a plant and a year, and the plantings page lists only the chosen year's, so a planting's test chooses its year on the dashboard first:

```js
await garden.hasPlantingYear('year: spring');
await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: started');
// ...sign on, then
await dashboardPage.chooseYear('year: spring');
```

`status: started` has six sown; without it the planting is as created. The world keeps up with what each step does to a planting (its status, counts, dates and plot), so `plantingDetailsPage.checkShowsPlanting('planting: early')` checks the lot.

**`browserClock` isn't a page either.** `browserClock.setTo('time: 2026-07-01T23:30:00-04:00')` fixes the browser's `new Date()`, for the dialogs that default to now. Timers still run. It checks first that the browser isn't on UTC, where a date pin shows nothing.

**A driver can hold or fail one of the app's calls.** `drivers/service-call-control.js` holds a call until released, or answers it with an error, for pins on how a page takes a slow or failed load. It matches only calls to the service, by their path under its base: the app's own pages have paths like the service's (`dashboard/planting-years`), and failing one of those fails the page itself, so a check that nothing's shown would pass on nothing at all. Such a check also checks the page is there.

**Adding a planting year needs the clock.** The add page proposes the year after the browser's calendar year, so a spec fixes the clock in a year it named first: `browserClock.setToNoonIn('year: last', 'on: 04-10')`. The year it adds is the one after, also a fixture year: `garden.hasPlantingYear` never picks the last of its worker's slice (see Cleanup).

**The garden, the journal and the activity log show the chosen year,** so their tests choose a year of their own, and fix the clock in 2026 (`browserClock.setTo('time: 2026-07-01T12:00:00-04:00')`): their dialogs default to now, and journal and log entries are timestamps, 1971 to 2037, kept apart from their year. `garden.hasPlanting(..., 'status: planted', 'plot: bed')` puts a planting in a plot, for the garden's cards.

**The harvests page, the journal and the activity log share a day timeline,** a component object on each: `harvestsPage.timeline.chooseDay('on: 2026-07-07')`. A day the test can't name ahead, today's, is named by the entry filed on it: `journalPage.timeline.checkDaysOf('entry: watered, planted')`. The timeline is FrDiary. One `drivers/day-timeline-driver.js` serves all three: it finds the days as the items of the list named Days, and the day shown by `aria-current`.

**The harvests and stats pages show the chosen year's harvests too.** `garden.hasHarvest('planting: early', 'quantity: 3', 'on: 2026-07-07')` files one at noon in New York on its day, in 2026: harvests are timestamps too. The stats count only plantings in a plot (the service's query joins the plot), so arrange them planted. `drivers/days.js` writes days as these pages do. The stats page has a tab each for plants and plantings, as component objects: `statsPage.showTab('tab: plantings')`, then `statsPage.plantings.choose('planting: early')`. Both tabs stay on the page, the one not shown hidden, so `drivers/stats-tab-driver.js` looks only in the shown one. `statsPage.holdStats()` holds the next visit's stats until `checkShowsNoTotalsWhileLoading()`; reach the page by `nav` then, since `open` empties the store. `plantingsPage.holdLoads()` and `checkListsNoneWhileLoading()` do the same for the plantings page. A harvest is of its plant's default type unless the step names one (`'type: pounds'`), and a stats card shows a column per type: `checkShowsStats` takes a `type: ...` group per column, in order.

**A harvest is filed under its planting's current year,** so a planting with harvests in two years is carried forward between them: `garden.hasPlantingYear('year: autumn', 'after: spring', 'carrying: early')` adds the year after `spring`, carrying forward `early`, which must be planted in `spring`. The service carries forward only when it adds a year, so there's no step to carry into a year that exists. A planting's details page has a Harvests tab, a year at a time: `plantingDetailsPage.checkShowsHarvests('planting: early', 'year: autumn')` expects the harvests the test filed in that year, and nothing else.

**The planning page counts days from the browser's today,** in New York (the config's `timezoneId`). Its drivers work out what it should read from the real date there. `garden.hasPlantingYear('year: spring', 'leap: no')` picks a year that isn't a leap year, and `'leap: yes'` one that is. Today used to be shown a day early in a leap year (A31), and the leap-year test would show it again.

**A bulk action is entered, reviewed, then confirmed.** `planningPage.selectPlantings('tab: To Start', 'planting: early, late')` names the plantings, `enterStart(...)`, `enterPlant(...)`, `enterRetire()` or `enterComment()` goes on to the review, and the world changes only at `confirmBulkAction()`. So a refused action leaves the world as it was.

**Uncaught errors are recorded.** `drivers/page-errors.js` keeps every error the page throws and nothing catches, unhandled rejections included, so a driver can check a page threw nothing (a missing planting, once A25's throw). Nothing fails a test for them on its own.

**Absence is checked once, after a sync point.** A page that shows nothing looks the same before it reacts as after. A driver checking for absence first waits for the service call it depends on to be answered (`drivers/service-calls.js` records the page's calls from the start of each test), or for the page that follows, then reads the page once.

**Navigation is checked at the destination.** A step that leads elsewhere (`loginPage.logIn(...)`) asserts nothing about where. The next step checks that, by URL and a marker (`dashboardPage.checkIsShown()`).

## Names and callers

`user: gardener` and `user: other-gardener` are the callers, and reserved names: each resolves to its account in `.env.ui`. The service has no roles, so the two can do the same things, and every step but a sign-on over another user's is the gardener's.

Everything else a spec names is an alias: `plot: bed` is a handle, and the real name is `ui-bed-<random>`, unique to the run. A later step resolves the alias through the world. A name used before it's given fails, naming the step that gives it.

## Getting a token

Signing on is a step, `loginPage.logIn('user: gardener')`. It plays feral's `/authorize` page, and leaves the rest to the app:
1. it opens the app's own `landing`, as feral's applications page links to it. With no sign-in there, the app starts a PKCE request, and sends the browser to feral's `/authorize`;
2. the driver answers that trip in place of feral's page: it logs in to feral as the gardener, and asks feral for a code for the app's request (`POST /authorize`). That feral session stays open until the test's cleanup, as a person's portal session does while they use the app: feral refuses a code whose session has ended, and ending the session ends the app's sign-in;
3. it sends the browser to the app's callback with the code, which the app redeems for an access token and a refresh token, kept by `@feral-auth/pkce-client`.

So every test runs the app's own sign-on code, and only feral's pages are skipped.

`loginPage.arriveFromThePortalAs('user: gardener')` signs on the same way, as when feral's applications page sends someone: its link names the portal as `iss`, so the app signs out of whatever sign-in it kept and signs on again. `checkSignedOnAs('user: other-gardener')` asks feral whose sign-in the browser keeps, since the app bar names no one, and `checkEarlierSignInEnded()` that feral refuses the one kept before.

One spec, `sign-on/round-trip.spec.js`, signs on as a person does instead: the SSO button, feral's `/authorize` and its login page (`feralLoginPage`), and back to the app's `/callback` with a code, which the app redeems for an access token and a refresh token, kept by `@feral-auth/pkce-client`. That's the authorization code flow with PKCE. It needs feral's app running too, and the redirect URI feral has registered for the app to be its callback, `http://localhost:5174/apps/vigilant-harvest/callback`, as `VITE_PKCE_REDIRECT_URI` in `.env.development` says. Without one, feral's `/authorize` says the app can't sign the user in, and the spec fails on feral's page.

The app restores a session from `localStorage`, so a reload stays signed on. Nothing is shared between tests: each signs on for itself.

To end a sign-in while the app is open, `appBar.loseSignIn()` ends it in feral at `/revoke`, then leaves a made-up access token in its place. The service checks a token itself, without asking feral, so the ended session's own token would still pass until it expired; the made-up one stands in for it, expired.

## Cleanup

What a test names is made up, and deleted afterwards.
- `plotsPage.addPlot('plot: bed')` and `garden.hasPlot('plot: bed')` make a plot named `ui-bed-<random>`.
- `garden.hasPlantingYear('year: spring')` makes a planting year from 8000 to 8999, picked at random from the worker's own slice of them: the years are split in 8, one slice for each worker running at once (`TEST_PARALLEL_INDEX`). Two workers picking the same year would fail one test with a 409, and its cleanup, which finds a year by number, would delete the other's journal and log entries.
- Categories, subcategories, plants, schedules and maps are named `ui-<alias>-<random>` the same way, whether made on the page or through `garden`. A made-up description starts with a name like that too, so a thing saved with its name in the wrong field still carries the prefix.
- The world remembers each one under its alias *before* the step creates it, so a step that fails halfway is still cleaned up.
- When the test ends, pass or fail, the world deletes everything it named, newest first, over the API, as the gardener, finding each by its unique name. It's best effort: what's gone is skipped, and a failure is a warning.
- Newest first deletes a plant before its subcategory, and a subcategory before its category, which the service requires: it refuses to delete a category that has subcategories (409).
- What hangs off a thing the test named goes with it, first: a planting's harvests, and a fixture year's maps, journal and activity-log entries, which the service won't let outlive them (409). A year added on the page may hold copies the test never named, and they go with it. So harvests and entries need no names of their own, and a test's entries stay in its own year. A schedule's items are deleted by the service with the schedule, so they need none either; a schedule renamed on the page is found by its old name too. A plot's place on a map goes with the map or with the plot, whichever is deleted first, so maps need no order against plots.
- What the service refuses with 409 is tried once more after the rest. Newest first is wrong only for what the service ties together on the side: a planting carried forward into a year the test added is older than that year, and holds it.
- A plant, plot or planting renamed on the page is remembered by its new name, and cleanup finds it by its old one too, in case the new one was never saved.
- Plantings a step makes on the service's side are named too, before the step: each split, and the remainder the service splits off when fewer are planted out than were sown, `<name>(2 Remaining)`, as `planting: <alias>-remainder`.
- It also ends the browser's own sign-in in feral, since most tests never press Logout, at `/revoke`, which ends its session too (`support/sessions.js`, `endSignInsIn`).

**After the last test, a residue check fails the run** if anything with a `ui-` name, or a planting year from 8000 to 8999, is still there: plots, maps, plants, plantings, categories and subcategories, schedules, years. Maps are read a year at a time, for every year, and a map in a fixture year counts whatever its name. A map, plant or schedule whose description starts `ui-` counts too, whatever its name: cleanup finds a thing by its name, so one saved under the wrong name would otherwise be left behind unseen. Harvests, journal and activity-log entries and schedule items hang off those. It throws from global teardown, which Playwright reports outside any test, and exits 1. (Setting `process.exitCode` there exits 0: Playwright sets its own.)

The service's acceptance suite uses `acc-` and 9000–9999, so neither suite's check flags the other's data.

To clear a leftover by hand, children first, in MySQL:

```sql
SET SQL_SAFE_UPDATES = 0;
START TRANSACTION;

DELETE h FROM harvests h JOIN plantings p ON p.planting_id = h.planting_id
 WHERE p.planting_name LIKE 'ui-%' OR p.current_planting_year BETWEEN 8000 AND 8999;
DELETE FROM plantings WHERE planting_name LIKE 'ui-%' OR current_planting_year BETWEEN 8000 AND 8999;
DELETE FROM garden_journal WHERE planting_year BETWEEN 8000 AND 8999;
DELETE FROM garden_activity_log WHERE planting_year BETWEEN 8000 AND 8999;
-- a map holds its year, so before the years; its plots' places go with it
DELETE FROM maps WHERE name LIKE 'ui-%' OR description LIKE 'ui-%' OR planting_year BETWEEN 8000 AND 8999;
DELETE FROM planting_years WHERE planting_year BETWEEN 8000 AND 8999;
DELETE FROM plants WHERE friendly_name LIKE 'ui-%' OR plant_description LIKE 'ui-%';
DELETE FROM plots WHERE friendly_name LIKE 'ui-%';
DELETE FROM activity_schedules WHERE name LIKE 'ui-%' OR description LIKE 'ui-%';
DELETE FROM plant_subcategories WHERE subcategory_name LIKE 'ui-%';
DELETE FROM plant_categories WHERE category_name LIKE 'ui-%';

-- check what's left, then COMMIT, or ROLLBACK if anything looks wrong
COMMIT;
SET SQL_SAFE_UPDATES = 1;
```

## Known-broken behaviour

Known-wrong behaviour is pinned, not skipped. A `// DocumentsCurrentBehavior:` comment above the test says what happens today and what should happen. The test title and the step name the intent. The driver method names today's behaviour, so it's the one thing a fix renames. Every pin has a row in the project's pinned-behaviour backlog, shared with the unit suite.

## The DSL dependency

`@feral-auth/ts-simple-dsl` is in `devDependencies` with a `^1` range. It follows semver from 1.0.0, so the range takes its fixes, and a breaking change waits for a major version that has to be chosen.

## Adding a test

1. Write the spec first, in the steps you wish existed: `await plotsPage.addPlot('plot: bed')`.
2. Add the step to the page or component object. Declare its parameters with `parseDslArgs` (`parseDslArgs(args, {})` for none), then delegate to the driver.
3. Add the driver method, with its locators and assertions. Read the page's accessibility tree in a real browser first (`page.locator('body').ariaSnapshot()`): Vuetify's roles aren't what its markup suggests. A new kind of check becomes a primitive in `assertions.js`.
4. For a new page, add a driver in `drivers/drivers.js` and a fixture in `ui-test.js`. For a new component, add a driver too, and expose it as a property of each page that has it. For a new kind of thing a test names, add it to the world, to cleanup's `kinds`, and to the residue check.
5. Run it. A misspelled parameter fails only at runtime.
6. Check the layering:
   ```bash
   grep -rnE --include=*.js "\bexpect\(|import \{[^}]*\bexpect\b" spec/ui spec/helpers/ui   # assertions.js only
   grep -rn --include=*.js "getBy\|locator(" spec/ui spec/helpers/ui/pages spec/helpers/ui/components  # nothing
   grep -rn --include=*.js "^import" spec/ui                                  # ui-test only
   grep -rn --include=*.js "fetch(" spec/ui spec/helpers/ui                   # service-client only
   grep -rn --include=*.js "from '@/\|/src/" spec/ui spec/helpers/ui          # nothing
   ```

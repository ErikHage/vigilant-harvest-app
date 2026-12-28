import { test } from '../../helpers/ui/ui-test';

// The planning page plans the chosen year, so each test chooses a year of
// its own. It counts from the browser's today, in New York: the drivers work
// out what they should read from the real date there. Arranged plantings
// have a lead time of six weeks and a target planting date of May 1

test.describe('The planning page', () => {
    test.beforeEach(async ({ garden, loginPage, dashboardPage }) => {
        await garden.hasCategory('category: tomatoes');
        await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
        await garden.hasPlant('plant: sungold', 'subcategory: cherry');
        await garden.hasPlantingYear('year: spring', 'leap: no');
        await garden.hasPlanting('planting: seeds', 'plant: sungold', 'year: spring');
        await garden.hasPlanting('planting: starts', 'plant: sungold', 'year: spring', 'status: started');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: spring');
        await dashboardPage.checkYearIsChosen('year: spring');
    });

    // The test's years are thousands of years away, so the countdown and each
    // row's days until run to millions
    test('plans the year: the plantings to start, and those to plant out', async ({ planningPage }) => {
        await planningPage.open();
        await planningPage.checkIsShown();

        await planningPage.checkShowsPlantingDay('year: spring');
        await planningPage.checkListsToStart('planting: seeds');
        await planningPage.checkListsToPlant('planting: starts');
    });

    test('groups the plantings by when they\'re due, and counts them', async ({ planningPage }) => {
        await planningPage.open();
        await planningPage.checkIsShown();

        await planningPage.checkListsAsLater('tab: To Start', 'planting: seeds');
        await planningPage.checkListsAsLater('tab: To Plant', 'planting: starts');
    });

    // The last frost is April 15. The second plant is safe by its tag
    test('marks the plantings due in the ground before the last frost', async ({ garden, planningPage }) => {
        await garden.hasPlant('plant: kale', 'subcategory: cherry', 'tags: Cold Tolerant');
        await garden.hasPlanting('planting: hardy', 'plant: kale', 'year: spring');
        await planningPage.open();
        await planningPage.checkFrostRisk('tab: To Start', 'planting: seeds', 'expect: not at risk');

        await planningPage.selectAllPlantings('tab: To Start', 'planting: seeds, hardy');
        await planningPage.openBulkAction();
        await planningPage.enterShift('weeks: 3', 'direction: Earlier');
        await planningPage.confirmBulkAction();
        await planningPage.selectAllPlantings('tab: To Plant', 'planting: starts');
        await planningPage.openBulkAction();
        await planningPage.enterShift('weeks: 3', 'direction: Earlier');
        await planningPage.confirmBulkAction();

        await planningPage.checkFrostRisk('tab: To Plant', 'planting: starts', 'expect: at risk');
        await planningPage.checkFrostRisk('tab: To Start', 'planting: seeds', 'expect: at risk');
        await planningPage.checkFrostRisk('tab: To Start', 'planting: hardy', 'expect: not at risk');
    });

    test('shows the season on a timeline', async ({ garden, planningPage, plantingDetailsPage }) => {
        await garden.hasPlanting('planting: more', 'plant: sungold', 'year: spring');
        await planningPage.open();
        await planningPage.checkIsShown();
        await planningPage.selectPlantings('tab: To Start', 'planting: more');
        await planningPage.openBulkAction();
        await planningPage.enterShift('weeks: 2', 'direction: Later');
        await planningPage.confirmBulkAction();

        await planningPage.checkTimelineShows('planting: seeds, starts, more');
        await planningPage.checkSearchFindsOnTimeline('planting: seeds');
        await planningPage.openPlantingFromTimeline('planting: seeds');
        await plantingDetailsPage.checkIsShownFor('planting: seeds');
    });

    test('finds a planting by name', async ({ garden, planningPage }) => {
        await garden.hasPlanting('planting: more', 'plant: sungold', 'year: spring');
        await planningPage.open();
        await planningPage.checkIsShown();

        await planningPage.checkSearchFinds('tab: To Start', 'planting: more');
        await planningPage.checkSearchFindsNothing('tab: To Start', 'planting: starts');
    });

    test('adds a planting to the plan', async ({ planningPage, plantingDetailsPage }) => {
        await planningPage.open();
        await planningPage.checkIsShown();

        await planningPage.addPlanting('planting: fresh', 'plant: sungold', 'year: spring');

        await planningPage.checkSearchFinds('tab: To Start', 'planting: fresh');
        await planningPage.openPlanting('planting: fresh');
        await plantingDetailsPage.checkShowsPlanting('planting: fresh');
    });

    test('opens a planting from the plan', async ({ planningPage, plantingDetailsPage }) => {
        await planningPage.open();
        await planningPage.checkIsShown();
        await planningPage.checkListsToPlant('planting: starts');

        await planningPage.openPlanting('planting: starts');

        await plantingDetailsPage.checkIsShownFor('planting: starts');
    });

    // The details page loaded no plants, so reached from the plan, which
    // doesn't either, it showed the plant's id (backlog A32)
    test('names the plant of a planting opened from the plan', async ({ planningPage, plantingDetailsPage }) => {
        await planningPage.open();
        await planningPage.checkListsToPlant('planting: starts');
        await planningPage.openPlanting('planting: starts');
        await plantingDetailsPage.checkIsShownFor('planting: starts');

        await plantingDetailsPage.checkNamesThePlant('planting: starts');
    });
});

// Each planting is checked on its own page afterwards, from the service
test.describe('Bulk actions on the planning page', () => {
    test.beforeEach(async ({ garden, loginPage, dashboardPage, planningPage }) => {
        await garden.hasPlot('plot: bed');
        await garden.hasCategory('category: tomatoes');
        await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
        await garden.hasPlant('plant: sungold', 'subcategory: cherry');
        await garden.hasPlantingYear('year: spring');
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');
        await garden.hasPlanting('planting: late', 'plant: sungold', 'year: spring');
        await garden.hasPlanting('planting: tray', 'plant: sungold', 'year: spring', 'status: started');
        await garden.hasPlanting('planting: pot', 'plant: sungold', 'year: spring', 'status: started');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: spring');
        await dashboardPage.checkYearIsChosen('year: spring');
        await planningPage.open();
        await planningPage.checkIsShown();
    });

    test('starts plantings, each with its own number', async ({ planningPage, plantingsPage, plantingDetailsPage }) => {
        await planningPage.selectAllPlantings('tab: To Start', 'planting: early, late');
        await planningPage.openBulkAction();
        await planningPage.checkBulkActionOffers('actions: Start, Plant, Reschedule, Comment');
        await planningPage.enterStart('planting: early', 'number: 9', 'planting: late', 'number: 24');
        await planningPage.checkReviewShowsBulkAction();
        await planningPage.checkBackKeepsTheNumbersSown();
        await planningPage.reviewBulkAction();
        await planningPage.confirmBulkAction();

        await planningPage.checkNoneSelected('tab: To Plant', 'planting: early, late, tray, pot');
        await plantingsPage.open();
        await plantingsPage.viewPlanting('planting: early');
        await plantingDetailsPage.checkShowsPlanting('planting: early');
        await plantingsPage.open();
        await plantingsPage.viewPlanting('planting: late');
        await plantingDetailsPage.checkShowsPlanting('planting: late');
    });

    test('plants out all that were sown', async ({ planningPage, plantingsPage, plantingDetailsPage }) => {
        await planningPage.selectPlantings('tab: To Plant', 'planting: tray, pot');
        await planningPage.openBulkAction();
        await planningPage.checkBulkActionOffers('actions: Plant, Reschedule, Retire, Comment');
        await planningPage.enterPlant('plot: bed');
        await planningPage.checkReviewShowsBulkAction();
        await planningPage.confirmBulkAction();

        await planningPage.checkNoneSelected('tab: To Start', 'planting: early, late');
        await plantingsPage.open();
        await plantingsPage.viewPlanting('planting: tray');
        await plantingDetailsPage.checkShowsPlanting('planting: tray');
        await plantingsPage.open();
        await plantingsPage.viewPlanting('planting: pot');
        await plantingDetailsPage.checkShowsPlanting('planting: pot');
    });

    // Sown straight into the ground, with nothing recorded as sown
    test('plants a planting never started, with a number', async ({ planningPage, plantingsPage, plantingDetailsPage }) => {
        await planningPage.selectPlantings('tab: To Start', 'planting: early');
        await planningPage.openBulkAction();
        await planningPage.enterPlant('plot: bed', 'planting: early', 'number: 30');
        await planningPage.checkReviewShowsBulkAction();
        await planningPage.confirmBulkAction();

        await planningPage.checkNoneSelected('tab: To Start', 'planting: late');
        await plantingsPage.open();
        await plantingsPage.viewPlanting('planting: early');
        await plantingDetailsPage.checkShowsPlanting('planting: early');
    });

    test('comments on plantings', async ({ planningPage, plantingDetailsPage }) => {
        await planningPage.selectAllPlantings('tab: To Plant', 'planting: tray, pot');
        await planningPage.openBulkAction();
        await planningPage.enterComment();
        await planningPage.checkReviewShowsBulkAction();
        await planningPage.confirmBulkAction();

        await planningPage.openPlanting('planting: tray');
        await plantingDetailsPage.checkHistoryShows('planting: tray');
        await planningPage.open();
        await planningPage.checkNoneSelected('tab: To Plant', 'planting: tray, pot');
        await planningPage.openPlanting('planting: pot');
        await plantingDetailsPage.checkHistoryShows('planting: pot');
    });

    test('ticks all that are due at the same time', async ({ planningPage }) => {
        await planningPage.selectLaterPlantings('tab: To Plant', 'planting: tray, pot');
        await planningPage.openBulkAction();
        await planningPage.enterRetire();

        await planningPage.checkReviewShowsBulkAction();
    });

    // The sowing day moves with the planting day
    test('reschedules plantings to a day', async ({ planningPage, plantingDetailsPage }) => {
        await planningPage.selectAllPlantings('tab: To Start', 'planting: early, late');
        await planningPage.openBulkAction();
        await planningPage.enterRescheduleTo('day: 05-20');
        await planningPage.checkReviewShowsBulkAction();
        await planningPage.confirmBulkAction();

        await planningPage.checkNoneSelected('tab: To Start', 'planting: early, late');
        await planningPage.checkPlansToStart('planting: early');
        await planningPage.checkPlansToStart('planting: late');
        await planningPage.openPlanting('planting: early');
        await plantingDetailsPage.checkHistoryShows('planting: early');
    });

    test('moves plantings by weeks, later and earlier', async ({ planningPage }) => {
        await planningPage.selectPlantings('tab: To Plant', 'planting: tray');
        await planningPage.openBulkAction();
        await planningPage.enterShift('weeks: 2', 'direction: Later');
        await planningPage.checkReviewShowsBulkAction();
        await planningPage.confirmBulkAction();
        await planningPage.checkListsToPlant('planting: pot, tray');

        await planningPage.selectAllPlantings('tab: To Plant', 'planting: pot, tray');
        await planningPage.openBulkAction();
        await planningPage.enterShift('weeks: 3', 'direction: Earlier');
        await planningPage.confirmBulkAction();
        await planningPage.checkListsToPlant('planting: pot, tray');
    });

    test('moves nothing out of the plan\'s year', async ({ planningPage }) => {
        await planningPage.selectPlantings('tab: To Plant', 'planting: tray');
        await planningPage.openBulkAction();
        await planningPage.enterShift('weeks: 40', 'direction: Later');
        await planningPage.checkRescheduleIsRefusedFor('planting: tray');
        await planningPage.cancelBulkAction();

        await planningPage.checkPlansToPlant('planting: tray');
    });

    test('retires plantings', async ({ planningPage }) => {
        await planningPage.selectPlantings('tab: To Plant', 'planting: tray');
        await planningPage.openBulkAction();
        await planningPage.enterRetire();
        await planningPage.checkReviewShowsBulkAction();
        await planningPage.confirmBulkAction();

        await planningPage.checkNoneSelected('tab: To Plant', 'planting: pot');
    });

    // The planting retired elsewhere leaves the plan once the dialog is left
    test('changes nothing when one planting can\'t take the action', async ({ garden, planningPage }) => {
        await planningPage.selectAllPlantings('tab: To Plant', 'planting: tray, pot');
        await garden.retirePlanting('planting: pot');
        await planningPage.openBulkAction();
        await planningPage.enterRetire();
        await planningPage.checkBulkActionIsRefusedFor('planting: pot');
        await planningPage.cancelBulkAction();

        await planningPage.checkListsToPlant('planting: tray');
    });

    test('forgets the selection on the other tab', async ({ planningPage }) => {
        await planningPage.selectPlantings('tab: To Start', 'planting: early');

        await planningPage.checkNoneSelected('tab: To Plant', 'planting: tray, pot');
        await planningPage.checkNoneSelected('tab: To Start', 'planting: early, late');
    });
});

test.describe('The planning page, in a leap year', () => {
    test.beforeEach(async ({ garden, loginPage, dashboardPage }) => {
        await garden.hasPlantingYear('year: leap', 'leap: yes');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: leap');
        await dashboardPage.checkYearIsChosen('year: leap');
    });

    // Today was today's day of the year, counted in the chosen year (backlog
    // A31): in a leap year, from March on, the day before. So this tells the
    // two apart only from March on, while today isn't in a leap year too
    test('shows today\'s date', async ({ planningPage }) => {
        await planningPage.open();
        await planningPage.checkIsShown();

        await planningPage.checkShowsToday('year: leap');
    });
});

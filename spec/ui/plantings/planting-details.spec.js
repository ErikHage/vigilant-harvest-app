import { test } from '../../helpers/ui/ui-test';

// Each test arranges its planting, created or started, in a year of its own,
// chosen, and reaches its details page from the plantings page

test.describe('A planting\'s details page', () => {
    test.beforeEach(async ({ garden, loginPage, dashboardPage }) => {
        await garden.hasCategory('category: tomatoes');
        await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
        await garden.hasPlant('plant: sungold', 'subcategory: cherry');
        await garden.hasPlantingYear('year: spring');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: spring');
        await dashboardPage.checkYearIsChosen('year: spring');
    });

    const view = async (plantingsPage, plantingDetailsPage, alias) => {
        await plantingsPage.open();
        await plantingsPage.checkIsShown();
        await plantingsPage.viewPlanting(`planting: ${alias}`);
        await plantingDetailsPage.checkIsShownFor(`planting: ${alias}`);
    };

    // The history's first entry says the planting was created, and with what
    // name. It showed the planting's fields as JSON, as the service files its
    // creation (backlog B34)
    test('shows a new planting, the actions it allows, and its history', async ({
        garden, plantingsPage, plantingDetailsPage,
    }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');

        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.checkShowsPlanting('planting: early');
        await plantingDetailsPage.checkOffersActions('actions: Comment, Start, Plant, Delete');
        await plantingDetailsPage.checkHistoryShows('planting: early');
    });

    // At 23:30 in New York it's already the next day in UTC. The dialog sends
    // the local day, YYYY-MM-DD, so the planting is sown on the day shown
    test('starts a planting, sown on the day the dialog shows, in a New York evening', async ({
        garden, browserClock, plantingsPage, plantingDetailsPage,
    }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');
        await browserClock.setTo('time: 2026-07-01T23:30:00-04:00');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.startPlanting('planting: early', 'count: 6');

        await plantingDetailsPage.checkIsShownFor('planting: early');
        await plantingDetailsPage.checkShowsPlanting('planting: early');
        await plantingDetailsPage.checkOffersActions('actions: Comment, Split, Plant, Retire');
    });

    // Four of the six sown are planted out, so the service splits the other two
    // off as a started planting of their own, "<name>(2 Remaining)"
    test('plants a started planting in a plot, and keeps the rest started', async ({
        garden, plantingsPage, plantingDetailsPage,
    }) => {
        await garden.hasPlot('plot: bed');
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: started');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.plantPlanting('planting: early', 'plot: bed', 'count: 4');

        await plantingDetailsPage.checkIsShownFor('planting: early');
        await plantingDetailsPage.checkShowsPlanting('planting: early');
        await plantingDetailsPage.checkOffersActions('actions: Comment, Retire');
        await plantingsPage.open();
        await plantingsPage.checkPlantingFound('planting: early');
        await plantingsPage.checkPlantingFound('planting: early-remainder');
    });

    // The dialog opened on 0, and planting 0 split all six off (service e7f8ea3)
    test('plants all that were sown, unless told otherwise', async ({ garden, plantingsPage, plantingDetailsPage }) => {
        await garden.hasPlot('plot: bed');
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: started');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.plantAllThatWereSown('planting: early', 'plot: bed');

        await plantingDetailsPage.checkIsShownFor('planting: early');
        await plantingDetailsPage.checkShowsPlanting('planting: early');
    });

    test('starts a planting only with a number', async ({ garden, plantingsPage, plantingDetailsPage }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.checkStartNeedsANumber();
    });

    test('plants a planting only once a plot is chosen', async ({ garden, plantingsPage, plantingDetailsPage }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: started');
        await view(plantingsPage, plantingDetailsPage, 'early');
        await plantingDetailsPage.startPlantingWithNoPlot('planting: early', 'count: 6');

        await plantingDetailsPage.checkPlantNeedsAPlot();
    });

    test('splits a started planting into new ones, which keep the rest', async ({
        garden, plantingsPage, plantingDetailsPage,
    }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: started');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.splitPlanting('planting: early', 'split: left', 'count: 2', 'split: right', 'count: 3');

        await plantingsPage.checkIsShown();
        await plantingsPage.checkPlantingFound('planting: left');
        await plantingsPage.checkPlantingFound('planting: right');
        await plantingsPage.checkPlantingFound('planting: early');
    });

    test('splits a planting only once there\'s a split', async ({ garden, plantingsPage, plantingDetailsPage }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: started');
        await view(plantingsPage, plantingDetailsPage, 'early');
        await plantingDetailsPage.openSplitDialog();

        await plantingDetailsPage.checkSplitNeedsASplit();
    });

    test('retires a planting, after which only a comment is offered', async ({
        garden, plantingsPage, plantingDetailsPage,
    }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: started');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.retirePlanting('planting: early');

        await plantingDetailsPage.checkIsShownFor('planting: early');
        await plantingDetailsPage.checkOffersActions('actions: Comment');
    });

    test('deletes a new planting, and goes back to the year\'s plantings', async ({
        garden, plantingsPage, plantingDetailsPage,
    }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');
        await garden.hasPlanting('planting: late', 'plant: sungold', 'year: spring');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.deletePlanting('planting: early');

        await plantingsPage.checkIsShown();
        await plantingsPage.checkPlantingFound('planting: late');
        await plantingsPage.checkPlantingNotListed('planting: early');
    });

    test('adds a comment to the history', async ({ garden, plantingsPage, plantingDetailsPage }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.commentOn('planting: early');

        await plantingDetailsPage.checkHistoryShows('planting: early');
    });

    test('saves a new name, behind the lock', async ({ garden, plantingsPage, plantingDetailsPage }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.renamePlanting('planting: early');

        await plantingDetailsPage.checkIsShownFor('planting: early');
        await plantingDetailsPage.checkShowsPlanting('planting: early');
        // the history's entry once showed the update as JSON (backlog B34)
        await plantingDetailsPage.checkHistoryShowsRename('planting: early');
    });

    // Update was offered, and the service refused it
    test('updates a started planting only with a number sown', async ({ garden, plantingsPage, plantingDetailsPage }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: started');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.checkUpdateNeedsANumber('field: Number Sown');
    });

    test('updates a planted planting only with a number planted', async ({ garden, plantingsPage, plantingDetailsPage }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: planted');
        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.checkUpdateNeedsANumber('field: Number Planted');
    });

    // The tab renders before the page has copied the planting, so the field
    // is created with no date: its calendar opens on the planting's date
    // (backlog A21)
    test('keeps the target date when its calendar is closed without a pick', async ({
        garden, plantingsPage, plantingDetailsPage,
    }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');
        await view(plantingsPage, plantingDetailsPage, 'early');
        await plantingDetailsPage.checkShowsPlanting('planting: early');

        await plantingDetailsPage.checkTargetDateKeptByItsCalendar('planting: early');
    });

    // A harvest is filed under the planting's current year, so a harvest
    // before and after carrying the planting forward lands in each year. The
    // other planting's harvest, in the same year, shows the search is for
    // this planting alone
    test('shows a planting\'s harvests a year at a time, its current year first', async ({
        garden, plantingsPage, plantingDetailsPage,
    }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring', 'status: planted');
        await garden.hasPlanting('planting: late', 'plant: sungold', 'year: spring', 'status: planted');
        await garden.hasHarvest('planting: early', 'quantity: 3', 'on: 2026-07-10');
        await garden.hasHarvest('planting: early', 'quantity: 4', 'on: 2026-07-24');
        await garden.hasHarvest('planting: late', 'quantity: 9', 'on: 2026-07-10');
        await garden.hasPlantingYear('year: autumn', 'after: spring', 'carrying: early, late');
        await garden.hasHarvest('planting: early', 'quantity: 5', 'on: 2026-09-20');

        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.checkShowsHarvests('planting: early', 'year: autumn');
        await plantingDetailsPage.chooseHarvestYear('year: spring');
        await plantingDetailsPage.checkShowsHarvests('planting: early', 'year: spring');
    });

    test('says when a planting has no harvests in its year', async ({ garden, plantingsPage, plantingDetailsPage }) => {
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');

        await view(plantingsPage, plantingDetailsPage, 'early');

        await plantingDetailsPage.checkShowsHarvests('planting: early', 'year: spring');
    });

    // It used to throw after saying so, copying the planting it didn't get
    // (backlog A25)
    test('says when a planting doesn\'t exist', async ({ plantingDetailsPage }) => {
        await plantingDetailsPage.openUnknown();

        await plantingDetailsPage.checkSaysThePlantingWasNotFound();
    });
});

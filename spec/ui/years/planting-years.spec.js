import { test } from '../../helpers/ui/ui-test';

test.describe('The planting years pages', () => {
    test.beforeEach(async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
    });

    test('list a year with its dates, and show it with its plantings counted', async ({
        garden, plantingYearsPage, plantingYearDetailsPage,
    }) => {
        await garden.hasCategory('category: tomatoes');
        await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
        await garden.hasPlant('plant: sungold', 'subcategory: cherry');
        await garden.hasPlantingYear('year: spring');
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');
        await garden.hasPlanting('planting: late', 'plant: sungold', 'year: spring', 'status: started');
        await plantingYearsPage.open();
        await plantingYearsPage.checkIsShown();

        await plantingYearsPage.checkYearListed('year: spring');
        await plantingYearsPage.viewYear('year: spring');

        await plantingYearDetailsPage.checkIsShownFor('year: spring');
        await plantingYearDetailsPage.checkShowsYear('year: spring', 'created: 1', 'started: 1');
        await plantingYearDetailsPage.checkListsNothingCarriedForward('year: spring');
    });

    // The page proposes the year after the latest, passing over any more than
    // a year past the browser's calendar, so the clock is set in a year the
    // test owns: other workers' years are then too far ahead, or behind. Only
    // planted plantings are offered, under a heading that says so; it said
    // "not retired" (backlog B17 and B18). None is selected at first
    test('add the year after, carrying forward the planted plantings chosen', async ({
        garden, browserClock, plantingYearsPage, addPlantingYearPage, plantingYearDetailsPage,
    }) => {
        await garden.hasCategory('category: tomatoes');
        await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
        await garden.hasPlant('plant: sungold', 'subcategory: cherry');
        await garden.hasPlantingYear('year: last');
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: last', 'status: planted');
        await garden.hasPlanting('planting: middle', 'plant: sungold', 'year: last', 'status: planted');
        await garden.hasPlanting('planting: late', 'plant: sungold', 'year: last', 'status: started');
        await browserClock.setToNoonIn('year: last', 'on: 04-10');
        await plantingYearsPage.open();
        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.addYear();
        await addPlantingYearPage.checkIsShown();
        await addPlantingYearPage.checkProposesTheYearAfter('year: last');
        await addPlantingYearPage.checkCarriesForward('planting: early, middle');
        await addPlantingYearPage.checkSelectsNone('planting: early, middle');

        await addPlantingYearPage.selectAll();
        await addPlantingYearPage.deselect('planting: middle');
        await addPlantingYearPage.addYear('year: next', 'after: last', 'frost: 15', 'target: 20');

        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.checkYearListed('year: next');
        await plantingYearsPage.viewYear('year: next');
        await plantingYearDetailsPage.checkIsShownFor('year: next');
        await plantingYearDetailsPage.checkShowsYear('year: next', 'planted: 1');
        await plantingYearDetailsPage.checkListsCarriedForward('year: next', 'planting: early', 'since: last');
    });

    // The picker's years were loaded once, as the app opened, so a new one
    // couldn't be chosen until a reload (#28)
    test('add a year that can be chosen straight away', async ({
        garden, browserClock, dashboardPage, plantingYearsPage, addPlantingYearPage,
    }) => {
        await garden.hasPlantingYear('year: last');
        await browserClock.setToNoonIn('year: last', 'on: 04-10');
        await plantingYearsPage.open();
        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.addYear();
        await addPlantingYearPage.checkIsShown();
        await addPlantingYearPage.addYear('year: next', 'after: last', 'frost: 15', 'target: 20');
        await addPlantingYearPage.checkAsksToConfirmCarryingNothing('year: next');
        await addPlantingYearPage.confirmCarryingNothing();
        await plantingYearsPage.checkIsShown();

        await plantingYearsPage.nav.goTo('page: dashboard');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: next');

        await dashboardPage.checkYearIsChosen('year: next');
    });

    // Carrying nothing forward is rare, and loses the perennials, so it is
    // confirmed by typing a phrase
    test('add the year after carrying nothing forward, once confirmed', async ({
        garden, browserClock, plantingYearsPage, addPlantingYearPage, plantingYearDetailsPage,
    }) => {
        await garden.hasCategory('category: tomatoes');
        await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
        await garden.hasPlant('plant: sungold', 'subcategory: cherry');
        await garden.hasPlantingYear('year: last');
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: last', 'status: planted');
        await browserClock.setToNoonIn('year: last', 'on: 04-10');
        await plantingYearsPage.open();
        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.addYear();
        await addPlantingYearPage.checkIsShown();
        await addPlantingYearPage.checkOffersNoMapsFrom('year: last');

        await addPlantingYearPage.addYear('year: next', 'after: last', 'frost: 15', 'target: 20');
        await addPlantingYearPage.checkAsksToConfirmCarryingNothing('year: next');
        await addPlantingYearPage.checkConfirmationNeedsTheExactPhrase();
        await addPlantingYearPage.confirmCarryingNothing();

        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.viewYear('year: next');
        await plantingYearDetailsPage.checkIsShownFor('year: next');
        await plantingYearDetailsPage.checkShowsYear('year: next');
        await plantingYearDetailsPage.checkListsNothingCarriedForward('year: next');
    });

    // A garden's layout mostly carries over, so every map of the year before
    // is offered, above the plantings, and selected at first. Each copy is
    // its own map in the new year, with the same name and layout, so the
    // year before keeps its own
    test('add the year after, copying the maps chosen, each as it was', async ({
        garden, browserClock, plantingYearsPage, addPlantingYearPage, dashboardPage, mapsPage, mapDetailsPage,
    }) => {
        await garden.hasPlot('plot: bed');
        await garden.hasPlantingYear('year: last');
        await garden.hasMap('map: back', 'year: last', 'length: 240', 'width: 120', 'plot: bed', 'x: 48', 'y: 24', 'rotated: yes');
        await garden.hasMap('map: side', 'year: last');
        await browserClock.setToNoonIn('year: last', 'on: 04-10');
        await plantingYearsPage.open();
        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.addYear();
        await addPlantingYearPage.checkIsShown();
        await addPlantingYearPage.checkOffersToCopy('map: back, side');

        await addPlantingYearPage.deselectMap('map: side');
        await addPlantingYearPage.addYear('year: next', 'after: last', 'frost: 15', 'target: 20', 'copying: back');
        // nothing was planted the year before, so nothing is carried
        await addPlantingYearPage.confirmCarryingNothing();

        await plantingYearsPage.checkIsShown();
        await dashboardPage.open();
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: next');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.checkListsOnly('map: back-next');
        await mapsPage.openMap('map: back-next');
        await mapDetailsPage.checkIsShownFor('map: back-next');
        await mapDetailsPage.checkShowsMap('map: back-next');
    });

    test('add the year after copying no map, with no confirmation for the maps', async ({
        garden, browserClock, plantingYearsPage, addPlantingYearPage, dashboardPage, mapsPage,
    }) => {
        await garden.hasCategory('category: tomatoes');
        await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
        await garden.hasPlant('plant: sungold', 'subcategory: cherry');
        await garden.hasPlantingYear('year: last');
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: last', 'status: planted');
        await garden.hasMap('map: back', 'year: last');
        await browserClock.setToNoonIn('year: last', 'on: 04-10');
        await plantingYearsPage.open();
        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.addYear();
        await addPlantingYearPage.checkIsShown();
        await addPlantingYearPage.select('planting: early');

        await addPlantingYearPage.deselectAllMaps();
        await addPlantingYearPage.addYear('year: next', 'after: last', 'frost: 15', 'target: 20');

        await plantingYearsPage.checkIsShown();
        await dashboardPage.open();
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: next');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.checkListsNoneIn('year: next');
    });

    // Carrying a planting forward left its current year behind, and the
    // service files a new harvest under that year. So a harvest entered in the
    // new year went to the year before, and the new year's garden and
    // harvests pages never showed it (vigilant-harvest-service)
    test('file a harvest of a planting carried into the year after under that year', async ({
        garden, browserClock, plantingYearsPage, addPlantingYearPage, dashboardPage, gardenPage,
    }) => {
        await garden.hasCategory('category: tomatoes');
        await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
        await garden.hasPlant('plant: sungold', 'subcategory: cherry');
        await garden.hasPlantingYear('year: last');
        await garden.hasPlot('plot: bed');
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: last', 'status: planted', 'plot: bed');
        await browserClock.setToNoonIn('year: last', 'on: 04-10');
        await plantingYearsPage.open();
        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.addYear();
        await addPlantingYearPage.checkIsShown();
        await addPlantingYearPage.select('planting: early');
        await addPlantingYearPage.addYear('year: next', 'after: last', 'frost: 15', 'target: 20');
        await plantingYearsPage.checkIsShown();
        await dashboardPage.open();
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: next');
        await dashboardPage.checkYearIsChosen('year: next');
        await gardenPage.open();
        await gardenPage.checkIsShown();

        await gardenPage.enterHarvest('planting: early', 'quantity: 3');
        await gardenPage.confirmHarvests();

        // the card's total is the chosen year's harvests
        await gardenPage.checkShowsPlanting('planting: early');
    });

    test('add a year only once both its dates are picked', async ({
        garden, browserClock, plantingYearsPage, addPlantingYearPage,
    }) => {
        await garden.hasPlantingYear('year: last');
        await browserClock.setToNoonIn('year: last', 'on: 04-10');
        await plantingYearsPage.open();
        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.addYear();
        await addPlantingYearPage.checkIsShown();

        await addPlantingYearPage.checkCreateNeedsBothDates();
    });

    // The store holds the last year viewed until the year's own details
    // arrive, and the page shows none (backlog A15)
    test('show only the year opened, while it loads', async ({
        garden, plantingYearsPage, plantingYearDetailsPage,
    }) => {
        await garden.hasPlantingYear('year: spring');
        await garden.hasPlantingYear('year: autumn');
        await plantingYearsPage.open();
        await plantingYearsPage.checkIsShown();
        await plantingYearsPage.viewYear('year: spring');
        await plantingYearDetailsPage.checkIsShownFor('year: spring');
        await plantingYearDetailsPage.nav.goTo('page: plantingYears');
        await plantingYearsPage.checkIsShown();

        await plantingYearsPage.viewYearWhileItLoads('year: autumn');

        await plantingYearDetailsPage.checkShowsOnlyItsOwnYear('year: autumn', 'previous: spring');
    });

    test('say when the years can\'t be loaded', async ({ plantingYearsPage }) => {
        await plantingYearsPage.openWithTheListFailing();

        await plantingYearsPage.checkSaysTheYearsDidNotLoad();
    });
});

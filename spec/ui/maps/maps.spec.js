import { test } from '../../helpers/ui/ui-test';

// The list holds the maps of the planting year chosen. Each test chooses a
// year of its own, so they're its maps alone, but the tests still filter to
// the maps they name, or check what holds for every map

test.describe('The maps page', () => {
    test.beforeEach(async ({ garden, loginPage, dashboardPage }) => {
        // before the dashboard loads, so its year picker lists it
        await garden.hasPlantingYear('year: this');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: this');
    });

    test('lists a map, with its description and its size in feet and inches', async ({ garden, mapsPage }) => {
        await garden.hasMap('map: back', 'year: this');
        await mapsPage.open();
        await mapsPage.checkIsShown();

        await mapsPage.filter('map: back');

        await mapsPage.checkListsOnly('map: back');
    });

    test('lists every map by name', async ({ garden, mapsPage }) => {
        await garden.hasMap('map: side', 'year: this');
        await garden.hasMap('map: front', 'year: this');
        await mapsPage.open();
        await mapsPage.checkIsShown();

        await mapsPage.checkListsEveryMapByName('map: side, front');
    });

    // A garden rearranged keeps each year's maps as they were
    test("lists only the chosen year's maps", async ({ garden, mapsPage }) => {
        await garden.hasPlantingYear('year: other');
        await garden.hasMap('map: back', 'year: this');
        await garden.hasMap('map: old', 'year: other');
        await mapsPage.open();
        await mapsPage.checkIsShown();

        await mapsPage.checkListsOnly('map: back');
    });

    test('says when the chosen year has no maps', async ({ mapsPage }) => {
        await mapsPage.open();
        await mapsPage.checkIsShown();

        await mapsPage.checkListsNoneIn('year: this');
    });

    test('says when no map matches the filter', async ({ garden, mapsPage }) => {
        await garden.hasMap('map: back', 'year: this');
        await mapsPage.open();
        await mapsPage.checkIsShown();

        await mapsPage.filterForNoMap();

        await mapsPage.checkListsNone();
    });

    test('is reached from the drawer, under Garden', async ({ dashboardPage, mapsPage }) => {
        await dashboardPage.nav.goTo('page: maps');
        await mapsPage.checkIsShown();

        await mapsPage.breadcrumbs.checkLeadsToPage('section: Garden', 'page: Maps');
    });
});

test.describe('Creating a map', () => {
    test.beforeEach(async ({ garden, loginPage, dashboardPage, mapsPage }) => {
        // before the dashboard loads, so its year picker lists it
        await garden.hasPlantingYear('year: this');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: this');
        await mapsPage.open();
        await mapsPage.checkIsShown();
    });

    test('opens the new map, empty, and lists it', async ({ mapsPage, mapDetailsPage }) => {
        await mapsPage.createMap('map: side', 'year: this');

        await mapDetailsPage.checkIsShownFor('map: side');
        await mapDetailsPage.checkShowsMap('map: side');
        await mapDetailsPage.checkShowsNoPlots();
        await mapDetailsPage.breadcrumbs.goTo('crumb: Maps');
        await mapsPage.filter('map: side');
        await mapsPage.checkListsOnly('map: side');
    });

    test('offers Create only once a name and both sizes are given', async ({ mapsPage }) => {
        await mapsPage.openCreateDialog();

        await mapsPage.checkCreateNeedsTheRequiredFields();
    });

    test('keeps the dialog open, saying why, for a name already taken', async ({ garden, mapsPage }) => {
        await garden.hasMap('map: back', 'year: this');

        await mapsPage.createMapNamedLike('map: back');

        await mapsPage.checkCreateIsRejectedAsTaken('map: back');
    });

    // A name is taken only within its year: next year's copy keeps it
    test("creates a map named like another year's", async ({ garden, mapsPage, mapDetailsPage }) => {
        await garden.hasPlantingYear('year: other');
        await garden.hasMap('map: old', 'year: other');

        await mapsPage.createMap('map: side', 'year: this', 'like: old');

        await mapDetailsPage.checkIsShownFor('map: side');
        await mapDetailsPage.checkShowsMap('map: side');
    });
});

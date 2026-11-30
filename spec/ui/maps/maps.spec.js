import { test } from '../../helpers/ui/ui-test';

// The list holds every map, other tests' and the gardener's own, so the tests
// check only the maps they name, and filter to them, or check what holds for
// every map

test.describe('The maps page', () => {
    test.beforeEach(async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
    });

    test('lists a map, with its description and its size in feet and inches', async ({ garden, mapsPage }) => {
        await garden.hasMap('map: back');
        await mapsPage.open();
        await mapsPage.checkIsShown();

        await mapsPage.filter('map: back');

        await mapsPage.checkListsOnly('map: back');
    });

    test('lists every map by name', async ({ garden, mapsPage }) => {
        await garden.hasMap('map: side');
        await garden.hasMap('map: front');
        await mapsPage.open();
        await mapsPage.checkIsShown();

        await mapsPage.checkListsEveryMapByName('map: side, front');
    });

    test('says when no map matches the filter', async ({ garden, mapsPage }) => {
        await garden.hasMap('map: back');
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
    test.beforeEach(async ({ loginPage, dashboardPage, mapsPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await mapsPage.open();
        await mapsPage.checkIsShown();
    });

    test('opens the new map, empty, and lists it', async ({ mapsPage, mapDetailsPage }) => {
        await mapsPage.createMap('map: side');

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
        await garden.hasMap('map: back');

        await mapsPage.createMapNamedLike('map: back');

        await mapsPage.checkCreateIsRejectedAsTaken('map: back');
    });
});

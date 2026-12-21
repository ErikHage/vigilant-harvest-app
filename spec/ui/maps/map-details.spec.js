import { test } from '../../helpers/ui/ui-test';

// A map's page has no fixed address: each test opens its map from the maps
// page, as the gardener would

test.describe("A map's page", () => {
    test.beforeEach(async ({ garden, loginPage, dashboardPage }) => {
        // before the dashboard loads, so its year picker lists it
        await garden.hasPlantingYear('year: this');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: this');
    });

    test.describe('with plots on it', () => {
        test.beforeEach(async ({ garden, mapsPage, mapDetailsPage }) => {
            await garden.hasPlot('plot: bed');
            await garden.hasPlot('plot: fig');
            await garden.hasMap('map: back', 'year: this', 'length: 480', 'width: 240',
                'plot: bed', 'x: 24', 'y: 36',
                'plot: fig', 'x: 300', 'y: 120', 'rotated: yes');
            await mapsPage.open();
            await mapsPage.checkIsShown();
            await mapsPage.openMap('map: back');
            await mapDetailsPage.checkIsShownFor('map: back');
        });

        test('draws the map, and each plot where it is placed, a turned one turned', async ({ mapDetailsPage }) => {
            await mapDetailsPage.checkShowsMap('map: back');
        });

        // Wrapped and sized to fit, by an estimate the browser's own layout
        // checks here. They were one line at the drawing's size, cut off at
        // the plot's sides (until the follow-ups of 2026-12-13)
        test("fits each plot's name inside it, a turned one too", async ({ mapDetailsPage }) => {
            await mapDetailsPage.checkNamesFitTheirPlots('map: back');
        });

        test("shows a plot's details while the pointer is on it", async ({ mapDetailsPage }) => {
            await mapDetailsPage.pointAt('plot: fig');

            await mapDetailsPage.checkShowsCardFor('map: back', 'plot: fig');
        });

        // The map is 40' long, so 1' squares by default
        test('keys its grid, and redraws it at the spacing chosen, and back at Auto', async ({ mapDetailsPage }) => {
            await mapDetailsPage.grid.checkShows('spacing: 1 ft');

            await mapDetailsPage.grid.choose('spacing: 5 ft');
            await mapDetailsPage.grid.checkShows('spacing: 5 ft');

            await mapDetailsPage.grid.choose('spacing: auto');
            await mapDetailsPage.grid.checkShows('spacing: 1 ft');
        });

        test('leads back to the maps from its breadcrumbs', async ({ mapDetailsPage, mapsPage }) => {
            await mapDetailsPage.breadcrumbs.checkLeadsToMap('map: back');

            await mapDetailsPage.breadcrumbs.goTo('crumb: Maps');

            await mapsPage.checkIsShown();
        });
    });

    test('draws an inactive plot as inactive, and its card says so', async ({ garden, mapsPage, mapDetailsPage }) => {
        await garden.hasPlot('plot: old', 'active: no');
        await garden.hasMap('map: back', 'year: this', 'length: 240', 'width: 120', 'plot: old', 'x: 0', 'y: 0');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.openMap('map: back');
        await mapDetailsPage.checkIsShownFor('map: back');

        await mapDetailsPage.checkDrawsAsInactive('plot: old');
        await mapDetailsPage.pointAt('plot: old');
        await mapDetailsPage.checkShowsCardFor('map: back', 'plot: old');
    });

    // The service keeps the size a plot was placed at, and gives a plot's new
    // size only to the latest planting year's map. "this" has "next" after
    // it, so it's never the latest, whatever other workers add: its map keeps
    // the bed as it was, and a record of how the garden looked
    test("draws a plot resized since at the size it was placed at, on an earlier year's map", async ({
        garden, plotsPage, mapsPage, mapDetailsPage,
    }) => {
        await garden.hasPlot('plot: bed');
        await garden.hasPlantingYear('year: next', 'after: this');
        await garden.hasMap('map: back', 'year: this', 'length: 240', 'width: 120', 'plot: bed', 'x: 48', 'y: 24');
        await plotsPage.open();
        await plotsPage.checkIsShown();
        await plotsPage.editPlot('plot: bed');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.openMap('map: back');
        await mapDetailsPage.checkIsShownFor('map: back');

        await mapDetailsPage.checkShowsMap('map: back');
        await mapDetailsPage.pointAt('plot: bed');
        await mapDetailsPage.checkShowsCardFor('map: back', 'plot: bed');
    });

    // 100' long: 1' squares would be 100 along it, more than 60
    test("spaces a large map's grid wider by default", async ({ garden, mapsPage, mapDetailsPage }) => {
        await garden.hasMap('map: field', 'year: this', 'length: 1200', 'width: 240');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.openMap('map: field');
        await mapDetailsPage.checkIsShownFor('map: field');

        await mapDetailsPage.grid.checkShows('spacing: 2 ft');
    });

    test('says when no plot is on the map yet', async ({ garden, mapsPage, mapDetailsPage }) => {
        await garden.hasMap('map: bare', 'year: this');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.openMap('map: bare');
        await mapDetailsPage.checkIsShownFor('map: bare');

        await mapDetailsPage.checkShowsMap('map: bare');
        await mapDetailsPage.checkShowsNoPlots();
    });

    test("says when the map doesn't exist", async ({ mapDetailsPage }) => {
        await mapDetailsPage.openUnknown();

        await mapDetailsPage.checkSaysTheMapWasNotFound();
    });

    test.describe('on a touch screen', () => {
        test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

        test("shows a plot's details on a tap, and hides them on a tap off the plots", async ({
            garden, mapsPage, mapDetailsPage,
        }) => {
            await garden.hasPlot('plot: bed');
            await garden.hasMap('map: back', 'year: this', 'length: 240', 'width: 120', 'plot: bed', 'x: 48', 'y: 24');
            await mapsPage.open();
            await mapsPage.checkIsShown();
            await mapsPage.openMap('map: back');
            await mapDetailsPage.checkIsShownFor('map: back');

            await mapDetailsPage.tap('plot: bed');
            await mapDetailsPage.checkShowsCardFor('map: back', 'plot: bed');

            await mapDetailsPage.tapOffThePlots();
            await mapDetailsPage.checkShowsNoCard();
        });
    });
});

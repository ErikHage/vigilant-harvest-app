import { test } from '../../helpers/ui/ui-test';

// Each test opens its map's edit page from the map's own page, as the
// gardener would

test.describe("A map's edit page", () => {
    test.beforeEach(async ({ garden, loginPage, dashboardPage }) => {
        // before the dashboard loads, so its year picker lists it
        await garden.hasPlantingYear('year: this');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: this');
    });

    test.describe('on a map with two plots', () => {
        test.beforeEach(async ({ garden, mapsPage, mapDetailsPage, mapEditPage }) => {
            await garden.hasPlot('plot: bed');
            await garden.hasPlot('plot: fig');
            await garden.hasPlot('plot: lettuce');
            await garden.hasMap('map: back', 'year: this', 'length: 480', 'width: 240',
                'plot: bed', 'x: 0', 'y: 0',
                'plot: fig', 'x: 120', 'y: 0');
            await mapsPage.open();
            await mapsPage.checkIsShown();
            await mapsPage.openMap('map: back');
            await mapDetailsPage.checkIsShownFor('map: back');
            await mapDetailsPage.edit();
            await mapEditPage.checkIsShownFor('map: back');
        });

        test('saves a new name, description and size', async ({ mapEditPage, mapDetailsPage }) => {
            await mapEditPage.editDetails('map: back');

            await mapEditPage.save();

            await mapDetailsPage.checkIsShownFor('map: back');
            await mapDetailsPage.checkShowsMap('map: back');
            await mapDetailsPage.breadcrumbs.checkLeadsToMap('map: back');
        });

        test('places, moves, turns and removes plots, all in one save', async ({ mapEditPage, mapDetailsPage }) => {
            await mapEditPage.addPlot('map: back', 'plot: lettuce');
            await mapEditPage.movePlot('map: back', 'plot: lettuce', 'x: 0', 'y: 120');
            await mapEditPage.turnPlot('map: back', 'plot: fig');
            await mapEditPage.removePlot('map: back', 'plot: bed');

            await mapEditPage.save();

            await mapDetailsPage.checkIsShownFor('map: back');
            await mapDetailsPage.checkShowsMap('map: back');
        });

        test("keeps the edits, giving the service's reason, for plots that overlap", async ({ mapEditPage }) => {
            // Placed at the corner, on top of the bed
            await mapEditPage.addPlot('map: back', 'plot: lettuce');

            await mapEditPage.save();

            await mapEditPage.checkSaveIsRejectedForOverlap('plot: bed, lettuce');
        });

        // The map is 480" by 240", and each plot 96" by 48"

        test('outlines and names two plots that overlap, until a drag leaves them sharing only an edge', async ({ mapEditPage }) => {
            await mapEditPage.checkLayout('map: back');
            await mapEditPage.checkNoneOutlined();

            // Placed at the corner, on top of the bed
            await mapEditPage.addPlot('map: back', 'plot: lettuce');
            await mapEditPage.checkOutlined('plot: bed, lettuce');
            await mapEditPage.checkNamesOverlap('plot: bed, lettuce');

            // Its north edge on the bed's south edge
            await mapEditPage.dragPlot('map: back', 'plot: lettuce', 'east: 0', 'south: 48');
            await mapEditPage.checkLayout('map: back');
            await mapEditPage.checkNoneOutlined();
        });

        test("outlines and names a plot typed past the map's edge", async ({ mapEditPage }) => {
            // 400" + 96" goes 16" past the east edge
            await mapEditPage.movePlot('map: back', 'plot: fig', 'x: 400', 'y: 0');

            await mapEditPage.checkOutlined('plot: fig');
            await mapEditPage.checkNamesPlotPastEdge('plot: fig');
        });

        test('drags a plot to a new place on the preview, and saves it', async ({ mapEditPage, mapDetailsPage }) => {
            await mapEditPage.addPlot('map: back', 'plot: lettuce');
            await mapEditPage.dragPlot('map: back', 'plot: lettuce', 'east: 24', 'south: 120');
            await mapEditPage.checkLayout('map: back');

            await mapEditPage.save();

            await mapDetailsPage.checkIsShownFor('map: back');
            await mapDetailsPage.checkShowsMap('map: back');
        });

        test('stops a dragged plot at the edge of the map', async ({ mapEditPage, mapDetailsPage }) => {
            // East to 420", past the edge at 384", and north past the edge at 0
            await mapEditPage.dragPlot('map: back', 'plot: fig', 'east: 300', 'south: -50');
            await mapEditPage.checkLayout('map: back');

            await mapEditPage.save();

            await mapDetailsPage.checkIsShownFor('map: back');
            await mapDetailsPage.checkShowsMap('map: back');
        });

        test('turns and removes plots from their menu, keeping a turned plot inside the map', async ({
            mapEditPage, mapDetailsPage,
        }) => {
            await mapEditPage.dragPlot('map: back', 'plot: fig', 'east: 0', 'south: 192');
            // Turned, the fig is 96" deep: it moves north to fit
            await mapEditPage.turnFromMenu('map: back', 'plot: fig');
            await mapEditPage.removeFromMenu('map: back', 'plot: bed');
            await mapEditPage.checkLayout('map: back');

            await mapEditPage.save();

            await mapDetailsPage.checkIsShownFor('map: back');
            await mapDetailsPage.checkShowsMap('map: back');
        });

        test.describe('on a touch screen', () => {
            test.use({ hasTouch: true });

            test('drags a plot with a finger', async ({ mapEditPage }) => {
                await mapEditPage.dragPlot('map: back', 'plot: bed', 'east: 12', 'south: 24', 'by: touch');

                await mapEditPage.checkLayout('map: back');
            });
        });

        test("redraws the preview's grid at the spacing chosen", async ({ mapEditPage }) => {
            await mapEditPage.grid.checkShows('spacing: 1 ft');

            await mapEditPage.grid.choose('spacing: 2 ft');

            await mapEditPage.grid.checkShows('spacing: 2 ft');
        });

        // The new size is 30' by 20': 60 squares of 6" along it
        test("follows the map's new size with the grid's default", async ({ mapEditPage }) => {
            await mapEditPage.editDetails('map: back');

            await mapEditPage.grid.checkShows('spacing: 6 in');
        });

        test('goes back to the map on Cancel', async ({ mapEditPage, mapDetailsPage }) => {
            await mapEditPage.cancel();

            await mapDetailsPage.checkIsShownFor('map: back');
            await mapDetailsPage.checkShowsMap('map: back');
        });
    });

    test('lists a plot on another map, saying which, but withholds it', async ({
        garden, mapsPage, mapDetailsPage, mapEditPage,
    }) => {
        await garden.hasPlot('plot: apple');
        await garden.hasMap('map: front', 'year: this', 'length: 240', 'width: 120', 'plot: apple', 'x: 0', 'y: 0');
        await garden.hasMap('map: back', 'year: this');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.openMap('map: back');
        await mapDetailsPage.checkIsShownFor('map: back');
        await mapDetailsPage.edit();
        await mapEditPage.checkIsShownFor('map: back');

        await mapEditPage.checkWithholdsPlotOnAnotherMap('plot: apple', 'map: front');
    });

    test('finds which map each plot is on in one call, reading no other map', async ({
        garden, mapsPage, mapDetailsPage, mapEditPage,
    }) => {
        await garden.hasPlot('plot: apple');
        await garden.hasMap('map: front', 'year: this', 'length: 240', 'width: 120', 'plot: apple', 'x: 0', 'y: 0');
        await garden.hasMap('map: side', 'year: this');
        await garden.hasMap('map: back', 'year: this');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.openMap('map: back');
        await mapDetailsPage.checkIsShownFor('map: back');
        await mapDetailsPage.edit();
        await mapEditPage.checkIsShownFor('map: back');

        await mapEditPage.checkReadsOnlyItsOwnMap('map: back');
    });
});

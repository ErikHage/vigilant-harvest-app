import { test } from '../../helpers/ui/ui-test';

// Each test opens its map's edit page from the map's own page, as the
// gardener would

test.describe("A map's edit page", () => {
    test.beforeEach(async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
    });

    test.describe('on a map with two plots', () => {
        test.beforeEach(async ({ garden, mapsPage, mapDetailsPage, mapEditPage }) => {
            await garden.hasPlot('plot: bed');
            await garden.hasPlot('plot: fig');
            await garden.hasPlot('plot: lettuce');
            await garden.hasMap('map: back', 'length: 480', 'width: 240',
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
        await garden.hasMap('map: front', 'length: 240', 'width: 120', 'plot: apple', 'x: 0', 'y: 0');
        await garden.hasMap('map: back');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.openMap('map: back');
        await mapDetailsPage.checkIsShownFor('map: back');
        await mapDetailsPage.edit();
        await mapEditPage.checkIsShownFor('map: back');

        await mapEditPage.checkWithholdsPlotOnAnotherMap('plot: apple', 'map: front');
    });
});

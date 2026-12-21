import { test } from '../../helpers/ui/ui-test';

test.describe('Deleting a map', () => {
    test.beforeEach(async ({ loginPage, dashboardPage, garden, mapsPage, mapDetailsPage }) => {
        // before the dashboard loads, so its year picker lists it
        await garden.hasPlantingYear('year: this');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
        await dashboardPage.chooseYear('year: this');
        await garden.hasPlot('plot: bed');
        await garden.hasPlot('plot: fig');
        await garden.hasMap('map: back', 'year: this', 'length: 480', 'width: 240',
            'plot: bed', 'x: 0', 'y: 0',
            'plot: fig', 'x: 120', 'y: 0');
        await mapsPage.open();
        await mapsPage.checkIsShown();
        await mapsPage.openMap('map: back');
        await mapDetailsPage.checkIsShownFor('map: back');
    });

    test('deletes the map once confirmed, and keeps its plots', async ({ mapDetailsPage, mapsPage, plotsPage }) => {
        await mapDetailsPage.deleteMap('map: back');

        await mapsPage.checkIsShown();
        // the year was the test's own, and this its only map
        await mapsPage.checkListsNoneIn('year: this');
        await plotsPage.open();
        await plotsPage.checkIsShown();
        await plotsPage.checkPlotListed('plot: bed');
        await plotsPage.checkPlotListed('plot: fig');
    });

    test('keeps the map when the delete is cancelled', async ({ mapDetailsPage }) => {
        await mapDetailsPage.cancelDeletingMap('map: back');

        await mapDetailsPage.checkIsShownFor('map: back');
        await mapDetailsPage.checkShowsMap('map: back');
    });
});

import { test } from '../../helpers/ui/ui-test';

test.describe('The plots page', () => {
    test.beforeEach(async ({ loginPage, dashboardPage }) => {
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
    });

    test('lists a plot that exists', async ({ garden, plotsPage }) => {
        await garden.hasPlot('plot: bed');

        await plotsPage.open();

        await plotsPage.checkPlotListed('plot: bed');
    });

    // The service makes every new plot active. The dialog sent one as
    // inactive, which the service ignored (backlog B24)
    test('lists a plot added through its dialog, as active', async ({ plotsPage }) => {
        await plotsPage.open();
        await plotsPage.checkIsShown();

        await plotsPage.addPlot('plot: bed');

        await plotsPage.checkPlotListed('plot: bed');
    });

    test('finds a plot by its name', async ({ garden, plotsPage }) => {
        await garden.hasPlot('plot: bed');
        await plotsPage.open();
        await plotsPage.checkIsShown();

        await plotsPage.checkPlotFound('plot: bed');
    });

    test('saves an edit made through a plot\'s pencil', async ({ garden, plotsPage }) => {
        await garden.hasPlot('plot: bed');
        await plotsPage.open();
        await plotsPage.checkIsShown();

        await plotsPage.editPlot('plot: bed');

        await plotsPage.checkPlotListed('plot: bed');
    });

    test('offers Create only once a plot\'s required fields are given', async ({ plotsPage }) => {
        await plotsPage.open();
        await plotsPage.checkIsShown();
        await plotsPage.openAddDialog();

        await plotsPage.checkCreateNeedsTheRequiredFields();
    });

    // The service checks a placed plot's new size against its map, and
    // refuses one that overlaps a neighbour (409). The dialog gave only
    // "Couldn't save" for a 409 until garden maps phase 4. It checks only the
    // latest planting year's map, which this test's year can't be sure of
    // being while other workers add theirs, so the 409 is faked; the
    // service's acceptance suite covers the rule itself
    test("keeps the dialog open, giving the service's reason, for a size that won't fit the plot's map", async ({
        garden, plotsPage,
    }) => {
        await garden.hasPlot('plot: bed');
        await garden.hasPlot('plot: fig');
        await garden.hasPlantingYear('year: this');
        // The edit makes the bed 10' by 3': past its neighbour's west edge
        await garden.hasMap('map: back', 'year: this', 'length: 240', 'width: 120',
            'plot: bed', 'x: 0', 'y: 0',
            'plot: fig', 'x: 96', 'y: 0');
        await plotsPage.open();
        await plotsPage.checkIsShown();
        await plotsPage.refuseSavesAsNotFitting('map: back');

        await plotsPage.tryToEditPlot('plot: bed');

        await plotsPage.checkEditIsRejectedForNotFittingTheMap('map: back');
    });
});

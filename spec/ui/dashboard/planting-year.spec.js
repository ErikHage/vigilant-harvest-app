import { test } from '../../helpers/ui/ui-test';

test.describe('Choosing the planting year', () => {
    test.beforeEach(async ({ garden, loginPage, dashboardPage }) => {
        await garden.hasPlantingYear('year: spring');
        await loginPage.logIn('user: gardener');
        await dashboardPage.checkIsShown();
    });

    test('makes it the year the app works on', async ({ dashboardPage }) => {
        await dashboardPage.chooseYear('year: spring');

        await dashboardPage.checkYearIsChosen('year: spring');
        await dashboardPage.appBar.checkShowsYear('year: spring');
    });

    test('keeps it across a reload', async ({ dashboardPage }) => {
        await dashboardPage.chooseYear('year: spring');
        await dashboardPage.checkYearIsChosen('year: spring');

        await dashboardPage.reload();

        await dashboardPage.checkIsShownAfterReload();
        await dashboardPage.checkYearIsChosen('year: spring');
        await dashboardPage.appBar.checkShowsYear('year: spring');
    });

    // As in January, before the new year is added. The app stayed on the year
    // that wasn't there, and the service refused every save (#28)
    test('falls back to the year before one that doesn\'t exist, with its data', async ({
        garden, dashboardPage, plantingsPage,
    }) => {
        await garden.hasCategory('category: tomatoes');
        await garden.hasSubcategory('subcategory: cherry', 'category: tomatoes');
        await garden.hasPlant('plant: sungold', 'subcategory: cherry');
        await garden.hasPlanting('planting: early', 'plant: sungold', 'year: spring');
        await dashboardPage.rememberTheYearAfter('year: spring');

        await plantingsPage.open();
        await plantingsPage.checkIsShown();

        await plantingsPage.appBar.checkShowsYear('year: spring');
        await plantingsPage.checkPlantingFound('planting: early');
    });
});

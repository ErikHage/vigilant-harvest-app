import { createTestingPinia } from '@pinia/testing';
import { nextTick } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { FrChip, FrListItem } from '@feral-auth/vue-components';
import PlantingYearDetailsPage from '@/components/views/dashboard/years/PlantingYearDetailsPage.vue';
import { usePlantingsStore, usePlantingYearsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

const year2026 = {
    plantingYear: 2026,
    lastFrostDate: '2026-05-01',
    targetPlantingDate: '2026-05-17',
    details: { createdPlantings: 9, startedPlantings: 9, plantedPlantings: 9, retiredPlantings: 9 },
};
// Two carried forward into 2026, one of them twice; two new in it
const plantings = [
    { plantingId: 'planting-1', name: 'Rhubarb', currentStatus: 'PLANTED', plantingYears: [2025, 2026] },
    { plantingId: 'planting-2', name: 'Walking onions', currentStatus: 'PLANTED', plantingYears: [2024, 2025, 2026] },
    { plantingId: 'planting-3', name: 'Sungold', currentStatus: 'STARTED', plantingYears: [2026] },
    { plantingId: 'planting-4', name: 'Garlic', currentStatus: 'RETIRED', plantingYears: [2026, 2027] },
];

// `plantingYear` is what the store holds when the page opens on
// /planting-years/<year>, and `yearPlantings` what the plantings store's
// plantingsOfYear answers. The store's own list is another year's
async function mountPage({ year = '2026', plantingYear = year2026, yearPlantings = plantings, extraState = {} } = {}) {
    const pinia = createTestingPinia({
        initialState: {
            plantingYears: { plantingYear, ...extraState },
            plantings: { plantings: [{ plantingId: 'other-year', currentStatus: 'CREATED' }] },
        },
    });
    const plantingsStore = usePlantingsStore(pinia);
    plantingsStore.plantingsOfYear.mockResolvedValue(yearPlantings);
    const $router = { push: vi.fn() };
    const wrapper = mountWithPlugins(PlantingYearDetailsPage, {
        global: { plugins: [pinia], mocks: { $route: { params: { year } }, $router } },
    });
    await flushPromises();
    return { wrapper, plantingYearsStore: usePlantingYearsStore(pinia), plantingsStore, $router };
}

// Each carried-forward row's name, status and first year
function carriedRows(wrapper) {
    return wrapper.findAll('.carried-row').map(row => [
        row.find('.planting-name').text(),
        row.findComponent(FrChip).props('label'),
        row.find('.since').text(),
    ]);
}

// Each status row's label and count
function statusRows(wrapper) {
    return wrapper.findAllComponents(FrListItem).map(item => [item.props('title'), item.find('.count').text()]);
}

describe('PlantingYearDetailsPage', () => {
    // Its plantings for itself, not into the store, whose list is the chosen
    // year's, which the other pages show (backlog B20)
    it("loads the year from the route, and that year's plantings, for itself", async () => {
        const { plantingYearsStore, plantingsStore } = await mountPage();

        expect(plantingYearsStore.fetchPlantingYear).toHaveBeenCalledWith('2026');
        expect(plantingsStore.plantingsOfYear).toHaveBeenCalledWith('2026');
        expect(plantingsStore.fetchPlantingsByYear).not.toHaveBeenCalled();
    });

    it('shows nothing until a year is loaded', async () => {
        const { wrapper } = await mountPage({ plantingYear: null });

        expect(wrapper.text()).toBe('');
    });

    it('shows the year and its dates, as UTC days', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.find('h1').text()).toBe('Planting Year 2026');
        expect(wrapper.findAll('h2').map(title => title.text()))
            .toEqual(['Key Dates', 'Planting Status', 'Carried Forward']);
        expect(wrapper.findAll('.key-dates dt').map(label => label.text())).toEqual(['Last frost', 'Target planting']);
        expect(wrapper.find('.last-frost').text()).toBe('May 1');
        expect(wrapper.find('.target-planting').text()).toBe('May 17');
    });

    // Not the store's list, nor the year's details, which the service fills
    // only in its list of years (backlog B20)
    it('counts the plantings by status, from the plantings it loaded', async () => {
        const { wrapper } = await mountPage();

        expect(statusRows(wrapper)).toEqual([
            ['Created', '0'],
            ['Started', '1'],
            ['Planted', '2'],
            ['Retired', '1'],
        ]);
    });

    // The service keeps no year a planting came from, so a planting of this
    // year with an earlier one was carried forward, and shows the first
    it('lists the plantings that belong to an earlier year too, oldest first', async () => {
        const { wrapper } = await mountPage();

        expect(carriedRows(wrapper)).toEqual([
            ['Walking onions', 'PLANTED', '2024'],
            ['Rhubarb', 'PLANTED', '2025'],
        ]);
        expect(wrapper.find('.none-carried').exists()).toBe(false);
    });

    it('colours each carried-forward status as the other pages do', async () => {
        const { wrapper } = await mountPage({ yearPlantings: [
            { plantingId: 'p-1', name: 'Rhubarb', currentStatus: 'RETIRED', plantingYears: [2025, 2026] },
        ] });

        expect(wrapper.find('.carried-row').findComponent(FrChip).props('color')).toBe('danger');
    });

    it('opens a carried-forward planting by its name', async () => {
        const { wrapper, $router } = await mountPage();

        await wrapper.findAll('.carried-row')[1].find('.planting-name').trigger('click');

        expect($router.push).toHaveBeenCalledWith({ name: 'PlantingDetailsPage', params: { plantingId: 'planting-1' } });
    });

    // rather than pushing the other columns off a phone
    it("wraps a long planting name in its button, from the button's start", async () => {
        const { wrapper } = await mountPage();

        const name = wrapper.find('.carried-row .planting-name');
        expect(name.classes()).toEqual(expect.arrayContaining(['fr-btn--wrap', 'fr-btn--start']));
    });

    it('says when nothing was carried forward', async () => {
        const { wrapper } = await mountPage({ yearPlantings: [plantings[2], plantings[3]] });

        expect(wrapper.findAll('.carried-row')).toHaveLength(0);
        expect(wrapper.find('.none-carried').text()).toBe('Nothing was carried forward into 2026.');
    });

    it('counts 0 for each status with no plantings', async () => {
        const { wrapper } = await mountPage({ yearPlantings: [] });

        expect(statusRows(wrapper).map(([, count]) => count)).toEqual(['0', '0', '0', '0']);
    });

    // The store still holds the last year viewed until the fetch returns, and
    // for good if it fails (backlog A15)
    it("shows no other year under a year's address", async () => {
        const { wrapper } = await mountPage({ year: '2030', plantingYear: year2026 });

        expect(wrapper.find('h1').exists()).toBe(false);
        expect(wrapper.text()).not.toContain('2026');
    });

    it("shows the planting-years store's load error", async () => {
        const { wrapper } = await mountPage({
            extraState: { plantingYearLoadError: 'error fetching planting year' },
        });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching planting year']);
    });

    it("shows the plantings store's load error, for the year's plantings", async () => {
        const { wrapper, plantingsStore } = await mountPage();

        plantingsStore.$patch({ yearPlantingsLoadError: 'error fetching plantings by year' });
        await nextTick();

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching plantings by year']);
    });
});

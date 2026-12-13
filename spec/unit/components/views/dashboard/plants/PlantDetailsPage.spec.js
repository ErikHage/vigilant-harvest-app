import { flushPromises } from '@vue/test-utils';
import { FrSpinner } from '@feral-auth/vue-components';
import { createTestingPinia } from '@pinia/testing';
import PlantDetailsPage from '@/components/views/dashboard/plants/PlantDetailsPage.vue';
import PlantDetailsTab from '@/components/plants/PlantDetailsTab.vue';
import PlantTaxonomyTab from '@/components/plants/PlantTaxonomyTab.vue';
import PlantSowingTab from '@/components/plants/PlantSowingTab.vue';
import PlantPlantingTab from '@/components/plants/PlantPlantingTab.vue';
import PlantGrowingTab from '@/components/plants/PlantGrowingTab.vue';
import PlantHarvestingTab from '@/components/plants/PlantHarvestingTab.vue';
import PlantSchedulesTab from '@/components/plants/PlantSchedulesTab.vue';
import { usePlantsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { aPlant } from '../../../../../helpers/plants';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

const plant = aPlant();

async function mountPage({ plantsById = { 'plant-1': plant }, state = {} } = {}) {
    const pinia = createTestingPinia({ initialState: { plants: { plantsById, ...state } } });
    const wrapper = mountWithPlugins(PlantDetailsPage, {
        global: { plugins: [pinia], mocks: { $route: { params: { plantId: 'plant-1' } } } },
    });
    await flushPromises();
    return { wrapper, store: usePlantsStore(pinia) };
}

const tabs = [
    ['Details', PlantDetailsTab],
    ['Taxonomy', PlantTaxonomyTab],
    ['Sowing', PlantSowingTab],
    ['Planting', PlantPlantingTab],
    ['Growing', PlantGrowingTab],
    ['Harvesting', PlantHarvestingTab],
    ['Schedules', PlantSchedulesTab],
];

describe('PlantDetailsPage', () => {
    it('loads the plant from the route', async () => {
        const { store } = await mountPage();

        expect(store.fetchPlantById).toHaveBeenCalledWith('plant-1');
    });

    it('shows nothing until the plant is in the store', async () => {
        const { wrapper } = await mountPage({ plantsById: {} });

        expect(wrapper.text()).toBe('');
    });

    // the page's own subtitle, under its title: the library's test hook
    it('shows the plant, with its category and subcategory under its name', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.find('h1').text()).toBe('Provider bush bean');
        expect(wrapper.find('.fr-page-title__subtitle').text()).toBe('Legumes / Beans');
    });

    it('has the seven tabs, and opens on Details', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.findAll('[role="tab"]').map(tab => tab.text())).toEqual(tabs.map(([label]) => label));
        expect(wrapper.findComponent(PlantDetailsTab).exists()).toBe(true);
        expect(wrapper.findComponent(PlantTaxonomyTab).exists()).toBe(false);
    });

    it.each(tabs.slice(1))('shows the %s tab when it is clicked, with the plant', async (label, component) => {
        const { wrapper } = await mountPage();

        await wrapper.findAll('[role="tab"]').find(tab => tab.text() === label).trigger('click');
        await flushPromises();

        expect(wrapper.findComponent(component).props('plant')).toEqual(plant);
    });

    it('shows a spinner while loading', async () => {
        const { wrapper } = await mountPage({ state: { loading: true } });

        expect(wrapper.findComponent(FrSpinner).exists()).toBe(true);
    });

    it("shows the plants store's load error", async () => {
        const { wrapper } = await mountPage({ state: { plantLoadError: 'error fetching plant' } });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching plant']);
    });

    it('shows the load error and the spinner without a plant', async () => {
        const { wrapper } = await mountPage({
            plantsById: {},
            state: { loading: true, plantLoadError: 'error fetching plant' },
        });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching plant']);
        expect(wrapper.findComponent(FrSpinner).exists()).toBe(true);
    });
});

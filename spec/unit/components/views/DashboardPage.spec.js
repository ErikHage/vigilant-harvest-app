import { h } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { RouterView } from 'vue-router';
import { createTestingPinia } from '@pinia/testing';
import DashboardPage from '@/components/views/DashboardPage.vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useCommonStore } from '@/store';
import { mountWithPlugins } from '../../../helpers/mount';
import { loadErrorsShown } from '../../../helpers/load-errors';

const year2026 = { plantingYear: 2026, lastFrostDate: '2026-05-10', firstFrostDate: '2026-10-12' };

// The dashboard with one child page that says what it is, and counts its loads
async function mountDashboard(common, { yearsLoad = () => {}, load = () => {} } = {}) {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/', component: DashboardPage, children: [{ path: '', component: { render: () => 'the page', mounted: load } }] }],
    });
    await router.push('/');
    const pinia = createTestingPinia({ initialState: { common } });
    const store = useCommonStore(pinia);
    store.fetchPlantingYears.mockImplementation(async () => yearsLoad(store));

    const wrapper = mountWithPlugins({ render: () => h(RouterView) }, { global: { plugins: [router, pinia] } });
    await flushPromises();
    return { wrapper, store };
}

describe('DashboardPage', () => {
    it('loads the planting years', async () => {
        const { store } = await mountDashboard({ plantingYear: 2026 });

        expect(store.fetchPlantingYears).toHaveBeenCalledTimes(1);
    });

    it('shows the page, with no drawer or container of its own: the shell has them', async () => {
        const { wrapper } = await mountDashboard({ plantingYear: 2026, selectedPlantingYear: year2026 });

        expect(wrapper.text()).toContain('the page');
        expect(wrapper.find('nav').exists()).toBe(false);
        expect(wrapper.find('.fr-container').exists()).toBe(false);
    });

    // The page loads its data as it mounts, before the years come
    it('loads the page again when the years move it to another year', async () => {
        const load = vi.fn();

        const { wrapper } = await mountDashboard({ plantingYear: 2027 }, {
            load, yearsLoad: store => { store.plantingYear = 2026; },
        });

        expect(load).toHaveBeenCalledTimes(2);
        expect(wrapper.text()).toContain('the page');
    });

    it('loads the page once when the year stays', async () => {
        const load = vi.fn();

        await mountDashboard({ plantingYear: 2026 }, { load });

        expect(load).toHaveBeenCalledTimes(1);
    });

    it("shows the common store's load error", async () => {
        const { wrapper } = await mountDashboard({
            plantingYear: 2026,
            plantingYearsLoadError: 'error fetching planting years',
        });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching planting years']);
    });
});

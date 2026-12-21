import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import MapDetailsPage from '@/components/views/dashboard/maps/MapDetailsPage.vue';
import GardenMapDrawing from '@/components/maps/GardenMapDrawing.vue';
import { useMapsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { aMapWithPlots } from '../../../../../helpers/maps';
import { createMemoryHistory, createRouter } from 'vue-router';
import { linkPaths } from '../../../../../helpers/routers';
import { isOpen, openAction, press } from '../../../../../helpers/action-dialogs';
import { httpError } from '../../../../../helpers/http-errors';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

// A router at the map's own page, so the page reads its id from the route as
// in the app, and its Edit link resolves
async function mapRouter(mapId) {
    const empty = { render: () => null };
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/dashboard/maps/:mapId', component: empty },
            { path: '/:path(.*)*', component: empty },
        ],
    });
    await router.push(`/dashboard/maps/${mapId}`);
    await router.isReady();
    vi.spyOn(router, 'push');
    return router;
}

async function mountPage({ state = {}, mapId = 'map-1' } = {}) {
    const pinia = createTestingPinia({ initialState: { maps: { map: aMapWithPlots(), ...state } } });
    const store = useMapsStore(pinia);
    const router = await mapRouter(mapId);
    const wrapper = mountWithPlugins(MapDetailsPage, {
        global: { plugins: [pinia, router] },
        attachTo: document.body,
    });
    await flushPromises();
    return { wrapper, store, router };
}

describe('MapDetailsPage', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it("loads the route's map", async () => {
        const { store } = await mountPage({ mapId: 'map-7' });

        expect(store.fetchMap).toHaveBeenCalledWith('map-7');
    });

    it('titles the page with the map, then its description, its size and its year, then draws it', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.find('h1').text()).toBe('Back garden');
        expect(wrapper.find('.map-description').text()).toBe('Behind the house');
        expect(wrapper.find('.map-size-summary').text()).toBe(`40' × 30'`);
        expect(wrapper.find('.map-year').text()).toBe('Planting year 2026');
        expect(wrapper.findComponent(GardenMapDrawing).props('map').mapId).toBe('map-1');
    });

    it('links to the map\'s edit page', async () => {
        const { wrapper } = await mountPage();

        expect(linkPaths(wrapper)).toEqual(['/dashboard/maps/map-1/edit']);
    });

    it('leaves out a description the map has none of', async () => {
        const { wrapper } = await mountPage({ state: { map: aMapWithPlots({ description: null }) } });

        expect(wrapper.find('.map-description').exists()).toBe(false);
    });

    it('says when no plot is on the map yet', async () => {
        const { wrapper } = await mountPage({ state: { map: aMapWithPlots({}, []) } });

        expect(wrapper.find('.map-empty').text()).toBe('No plots on this map yet');
    });

    it('says nothing of that with plots on the map', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.find('.map-empty').exists()).toBe(false);
    });

    // The store keeps the map last fetched: another map's must not show,
    // nor one left over when this one fails to load
    it("shows nothing of another map the store holds, only the load error", async () => {
        const { wrapper } = await mountPage({
            mapId: 'no-such-map',
            state: { mapLoadError: 'Map not found' },
        });

        expect(wrapper.find('h1').exists()).toBe(false);
        expect(wrapper.findComponent(GardenMapDrawing).exists()).toBe(false);
        expect(loadErrorsShown(wrapper)).toEqual(['Map not found']);
    });

    it('shows a spinner while the map loads', async () => {
        const { wrapper } = await mountPage({ state: { map: null, loading: true } });

        expect(wrapper.find('.fr-spinner').exists()).toBe(true);
    });

    it('deletes the map once confirmed, then goes back to the list', async () => {
        const { wrapper, store, router } = await mountPage();

        const dialog = await openAction(wrapper, 'Delete', 'Delete Map');
        await press(dialog, 'Delete');

        expect(store.deleteMap).toHaveBeenCalledWith('map-1');
        expect(router.push).toHaveBeenCalledWith('/dashboard/maps');
    });

    it('stays on the map when the delete fails', async () => {
        const { wrapper, store, router } = await mountPage();
        store.deleteMap.mockRejectedValue(httpError(500));

        const dialog = await openAction(wrapper, 'Delete', 'Delete Map');
        await press(dialog, 'Delete');

        expect(router.push).not.toHaveBeenCalledWith('/dashboard/maps');
        expect(isOpen()).toBe(true);
    });
});

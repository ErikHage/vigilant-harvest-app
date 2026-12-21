import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import MapsPage from '@/components/views/dashboard/maps/MapsPage.vue';
import { useMapsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { inputLabelled } from '../../../../../helpers/fields';
import { aMap } from '../../../../../helpers/maps';
import { linkPaths, linkRouter } from '../../../../../helpers/routers';
import { typeInto } from '../../../../../helpers/fields';
import { isOpen, openAction, press } from '../../../../../helpers/action-dialogs';
import { apiError, serviceErrorBody } from '../../../../../helpers/http-errors';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

// As GET /maps sends them, in no order the page relies on
const maps = [
    aMap({ mapId: 'map-1', name: 'Side yard', description: 'Along the fence', lengthInInches: 150, widthInInches: 36 }),
    aMap({ mapId: 'map-2', name: 'back garden', description: 'Behind the house', lengthInInches: 480, widthInInches: 360 }),
    aMap({ mapId: 'map-3', name: 'Front garden', description: null, lengthInInches: 240, widthInInches: 6 }),
];

// An error thrown by a render goes to `errorHandler`, as an app's would
async function mountPage({ state = {}, errorHandler } = {}) {
    const pinia = createTestingPinia({ initialState: { maps: { maps, ...state }, common: { plantingYear: 2026 } } });
    const store = useMapsStore(pinia);
    const router = linkRouter();
    vi.spyOn(router, 'push');
    const wrapper = mountWithPlugins(MapsPage, {
        global: { plugins: [pinia, router], ...(errorHandler ? { config: { errorHandler } } : {}) },
        attachTo: document.body,
    });
    await flushPromises();
    return { wrapper, store, router };
}

const rows = wrapper => wrapper.findAll('tbody tr').filter(row => row.findAll('td').length === 3)
    .map(row => row.findAll('td').map(cell => cell.text()));
const count = wrapper => wrapper.find('.map-count').text();

async function filterBy(wrapper, text) {
    await inputLabelled(wrapper, 'Filter maps').setValue(text);
    await flushPromises();
}

describe('MapsPage', () => {
    it("loads the selected planting year's maps", async () => {
        const { wrapper, store } = await mountPage();

        expect(wrapper.find('h1').text()).toBe('Maps');
        expect(store.fetchMaps).toHaveBeenCalledTimes(1);
        expect(store.fetchMaps).toHaveBeenCalledWith(2026);
    });

    it('lists the maps by name, in any case, with their descriptions and sizes in feet and inches', async () => {
        const { wrapper } = await mountPage();

        expect(rows(wrapper)).toEqual([
            ['back garden', 'Behind the house', `40' × 30'`],
            ['Front garden', '', `20' × 6"`],
            ['Side yard', 'Along the fence', `12' 6" × 3'`],
        ]);
        expect(count(wrapper)).toBe('3 of 3 maps');
    });

    it('filters by name or description, in any case', async () => {
        const { wrapper } = await mountPage();

        await filterBy(wrapper, 'FENCE');

        expect(rows(wrapper).map(([name]) => name)).toEqual(['Side yard']);
        expect(count(wrapper)).toBe('1 of 3 maps');
    });

    it('filters a map with no description by its name', async () => {
        const errorHandler = vi.fn();
        const { wrapper } = await mountPage({ errorHandler });

        await filterBy(wrapper, 'front');

        expect(errorHandler).not.toHaveBeenCalled();
        expect(rows(wrapper).map(([name]) => name)).toEqual(['Front garden']);
    });

    it('says when nothing matches', async () => {
        const { wrapper } = await mountPage();

        await filterBy(wrapper, 'zzz');

        expect(rows(wrapper)).toEqual([]);
        expect(wrapper.text()).toContain('No maps found');
        expect(count(wrapper)).toBe('0 of 3 maps');
    });

    it('says when the planting year has no maps', async () => {
        const { wrapper } = await mountPage({ state: { maps: [] } });

        expect(wrapper.text()).toContain('No maps in 2026');
        expect(count(wrapper)).toBe('0 of 0 maps');
    });

    // A size in feet and inches doesn't sort as text, and a description
    // needn't sort at all
    it('sorts by name alone', async () => {
        const { wrapper } = await mountPage();

        const sortable = wrapper.findAll('thead th').filter(th => th.classes('v-data-table__th--sortable'));

        expect(sortable.map(th => th.text())).toEqual(['Name']);
    });

    it('shows every map on one page, with no paging footer', async () => {
        const many = Array.from({ length: 12 }, (_, i) => aMap({ mapId: `map-${i}`, name: `Bed ${String(i).padStart(2, '0')}` }));
        const { wrapper } = await mountPage({ state: { maps: many } });

        expect(rows(wrapper)).toHaveLength(12);
        expect(wrapper.find('.fr-data-table__footer').exists()).toBe(false);
        expect(count(wrapper)).toBe('12 of 12 maps');
    });

    it('links each name to its map', async () => {
        const { wrapper } = await mountPage();

        expect(linkPaths(wrapper)).toEqual(['/dashboard/maps/map-2', '/dashboard/maps/map-3', '/dashboard/maps/map-1']);
    });

    it("shows the maps store's load error", async () => {
        const { wrapper } = await mountPage({ state: { mapsLoadError: 'error fetching maps' } });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching maps']);
    });

    describe('creating a map', () => {
        afterEach(() => {
            document.body.innerHTML = '';
        });

        async function createSideYard(wrapper) {
            const dialog = await openAction(wrapper, 'Create Map', 'Create Map');
            await typeInto(dialog, 'Name', 'Side yard');
            await typeInto(dialog, 'Length (inches)', '150');
            await typeInto(dialog, 'Width (inches)', '36');
            await press(dialog, 'Create');
        }

        it('creates the map, then opens it', async () => {
            const { wrapper, store, router } = await mountPage();
            store.createMap.mockResolvedValue(aMap({ mapId: 'map-9', name: 'Side yard' }));

            await createSideYard(wrapper);

            expect(store.createMap).toHaveBeenCalledWith({
                plantingYear: 2026, name: 'Side yard', description: null, lengthInInches: 150, widthInInches: 36,
            });
            expect(router.push).toHaveBeenCalledWith('/dashboard/maps/map-9');
            expect(isOpen()).toBe(false);
        });

        // createMap gives a toast, and rejects, so the dialog stays open and says why
        it('stays on the list, with the dialog open, when the save is refused', async () => {
            const { wrapper, store, router } = await mountPage();
            store.createMap.mockRejectedValue(apiError(400, serviceErrorBody(400, 'A map called "Side yard" already exists')));

            await createSideYard(wrapper);

            expect(router.push).not.toHaveBeenCalled();
            expect(isOpen()).toBe(true);
        });
    });
});

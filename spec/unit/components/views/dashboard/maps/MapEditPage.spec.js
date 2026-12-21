import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import { createMemoryHistory, createRouter } from 'vue-router';
import { FrSelect } from '@feral-auth/vue-components';
import MapEditPage from '@/components/views/dashboard/maps/MapEditPage.vue';
import GardenMapDrawing from '@/components/maps/GardenMapDrawing.vue';
import { useMapsStore, usePlotsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { buttonLabelled, inputLabelled } from '../../../../../helpers/fields';
import { apiError, serviceErrorBody } from '../../../../../helpers/http-errors';
import { aMapWithPlots, aPlacedPlot } from '../../../../../helpers/maps';
import { linkPaths } from '../../../../../helpers/routers';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

// The plots as GET /plots sends them: the bed and the fig are on this map
const plot = (plotId, friendlyName, overrides = {}) => ({
    plotId, friendlyName, lengthInInches: 96, widthInInches: 48, plotType: 'Raised Bed', isActive: true, ...overrides,
});
const plots = [
    plot('plot-1', 'North bed'),
    plot('plot-2', 'Fig', { lengthInInches: 36, widthInInches: 60, plotType: 'Tree' }),
    plot('plot-3', 'Lettuce bed'),
    plot('plot-4', 'Old bed', { isActive: false }),
    plot('plot-5', 'Apple', { plotType: 'Tree' }),
];
const theMap = aMapWithPlots({}, [
    aPlacedPlot(),
    aPlacedPlot({ plotId: 'plot-2', friendlyName: 'Fig', plotType: 'Tree', x: 300, y: 120, rotated: true, lengthOnMap: 60, widthOnMap: 36 }),
]);

// A router at the map's edit page, so the page reads its id from the route
async function editRouter(mapId) {
    const empty = { render: () => null };
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/dashboard/maps/:mapId/edit', component: empty },
            { path: '/:path(.*)*', component: empty },
        ],
    });
    await router.push(`/dashboard/maps/${mapId}/edit`);
    await router.isReady();
    vi.spyOn(router, 'push');
    return router;
}

// Every placement in the map's year, as GET /maps/placements sends them: this map's own too
const thePlacements = [
    { plotId: 'plot-1', mapId: 'map-1', mapName: 'Back garden' },
    { plotId: 'plot-2', mapId: 'map-1', mapName: 'Back garden' },
    { plotId: 'plot-5', mapId: 'map-2', mapName: 'Front garden' },
];

async function mountPage({ map = theMap, mapId = 'map-1', placements = thePlacements, state = {} } = {}) {
    const pinia = createTestingPinia({
        initialState: {
            maps: { map, ...state },
            plots: { plots, plotsById: Object.fromEntries(plots.map(each => [each.plotId, each])) },
        },
    });
    const maps = useMapsStore(pinia);
    maps.fetchPlacements.mockResolvedValue(placements);
    const router = await editRouter(mapId);
    const wrapper = mountWithPlugins(MapEditPage, { global: { plugins: [pinia, router] }, attachTo: document.body });
    await flushPromises();
    return { wrapper, maps, plotsStore: usePlotsStore(pinia), router };
}

const rows = wrapper => wrapper.findAll('.map-layout__row').map(row => ({
    name: row.find('.map-layout__name').text(),
    x: row.find('input[aria-label$="from the west"]').element.value,
    y: row.find('input[aria-label$="from the north"]').element.value,
    rotated: row.find('input[aria-label^="Rotate"]').element.checked,
}));
const previewPlots = wrapper => wrapper.findComponent(GardenMapDrawing).props('map').plots
    .map(({ friendlyName, x, y, lengthOnMap, widthOnMap }) => [friendlyName, x, y, lengthOnMap, widthOnMap]);
const save = wrapper => buttonLabelled(wrapper, 'Save');
const options = wrapper => {
    const { options: plots, optionLabel, optionDescription, optionDisabled } = wrapper.findComponent(FrSelect).props();
    return plots.map(plot => ({
        value: plot.plotId, title: optionLabel(plot), subtitle: optionDescription(plot), disabled: optionDisabled(plot),
    }));
};
const addPlot = async (wrapper, plotId) => {
    wrapper.findComponent(FrSelect).vm.$emit('update:modelValue', plotId);
    await flushPromises();
};

describe('MapEditPage', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it("loads the map, the plots, and where the other maps of the map's year place theirs", async () => {
        const { maps, plotsStore } = await mountPage();

        expect(maps.fetchMap).toHaveBeenCalledWith('map-1');
        expect(plotsStore.fetchPlots).toHaveBeenCalled();
        expect(maps.fetchPlacements).toHaveBeenCalledWith(2026);
    });

    it("shows the map's planting year, which can't be changed", async () => {
        const { wrapper } = await mountPage();

        const year = inputLabelled(wrapper, 'Planting year');
        expect(year.element.value).toBe('2026');
        expect(year.attributes('readonly')).toBeDefined();
    });

    // A plot keeps the size it was placed at on its map, as the service keeps
    // it, so an earlier year's map shows a bed resized since as it was then.
    // A plot new to the map is placed at its size now
    it('draws a saved plot at the size it was placed at, and an added one at its size now', async () => {
        const map = aMapWithPlots({}, [
            aPlacedPlot({ lengthOnMap: 80, widthOnMap: 40 }),
            aPlacedPlot({ plotId: 'plot-2', friendlyName: 'Fig', plotType: 'Tree', x: 300, y: 120, rotated: true, lengthOnMap: 50, widthOnMap: 30 }),
        ]);
        const { wrapper } = await mountPage({ map });

        await addPlot(wrapper, 'plot-3');

        expect(previewPlots(wrapper)).toEqual([
            ['North bed', 24, 36, 80, 40],
            ['Fig', 300, 120, 50, 30],
            ['Lettuce bed', 0, 0, 96, 48],
        ]);
    });

    it('keeps the size a saved plot was placed at when it is turned', async () => {
        const map = aMapWithPlots({}, [aPlacedPlot({ lengthOnMap: 80, widthOnMap: 40 })]);
        const { wrapper } = await mountPage({ map });

        wrapper.findComponent(GardenMapDrawing).vm.$emit('turn', 'plot-1');
        await flushPromises();

        expect(previewPlots(wrapper)).toEqual([['North bed', 24, 36, 40, 80]]);
    });

    it('starts from the map as saved', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.find('h1').text()).toBe('Edit Back garden');
        expect(inputLabelled(wrapper, 'Name').element.value).toBe('Back garden');
        expect(rows(wrapper)).toEqual([
            { name: 'North bed', x: '24', y: '36', rotated: false },
            { name: 'Fig', x: '300', y: '120', rotated: true },
        ]);
        expect(previewPlots(wrapper)).toEqual([['North bed', 24, 36, 96, 48], ['Fig', 300, 120, 60, 36]]);
    });

    it("offers every plot not on the map, by name, an inactive one marked, and one on another map withheld, saying which", async () => {
        const { wrapper } = await mountPage();

        expect(options(wrapper)).toEqual([
            { value: 'plot-5', title: 'Apple', subtitle: 'on Front garden', disabled: true },
            { value: 'plot-3', title: 'Lettuce bed', subtitle: undefined, disabled: false },
            { value: 'plot-4', title: 'Old bed (inactive)', subtitle: undefined, disabled: false },
        ]);
    });

    it('offers a plot taken off this map, as free, though the saved map still has it', async () => {
        const { wrapper } = await mountPage();

        await wrapper.find('button[aria-label="Remove North bed"]').trigger('click');

        expect(options(wrapper).find(option => option.value === 'plot-1'))
            .toEqual({ value: 'plot-1', title: 'North bed', subtitle: undefined, disabled: false });
    });

    it('offers every plot, none withheld, when the placements could not be read', async () => {
        const { wrapper } = await mountPage({ placements: [] });

        expect(options(wrapper).every(option => !option.disabled)).toBe(true);
    });

    it('places an added plot at the north-west corner, unturned, and draws it', async () => {
        const { wrapper } = await mountPage();

        await addPlot(wrapper, 'plot-3');

        expect(rows(wrapper).at(-1)).toEqual({ name: 'Lettuce bed', x: '0', y: '0', rotated: false });
        expect(previewPlots(wrapper).at(-1)).toEqual(['Lettuce bed', 0, 0, 96, 48]);
        expect(wrapper.findComponent(FrSelect).props('options').map(item => item.plotId)).not.toContain('plot-3');
    });

    it('takes a removed plot off the layout and the preview', async () => {
        const { wrapper } = await mountPage();

        await wrapper.find('button[aria-label="Remove North bed"]').trigger('click');

        expect(rows(wrapper).map(row => row.name)).toEqual(['Fig']);
        expect(previewPlots(wrapper).map(([name]) => name)).toEqual(['Fig']);
    });

    it("moves a plot, and turning it swaps its extents, in the preview", async () => {
        const { wrapper } = await mountPage();

        const row = wrapper.findAll('.map-layout__row')[0];
        await row.find('input[aria-label="North bed from the west"]').setValue('48');
        await row.find('input[aria-label="Rotate North bed"]').setValue(true);
        await flushPromises();

        expect(previewPlots(wrapper)[0]).toEqual(['North bed', 48, 36, 48, 96]);
    });

    it('lets the preview be edited', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.findComponent(GardenMapDrawing).props('editable')).toBe(true);
    });

    it("takes a plot's place from a drag on the preview", async () => {
        const { wrapper } = await mountPage();

        wrapper.findComponent(GardenMapDrawing).vm.$emit('move', 'plot-1', { x: 100, y: 7 });
        await flushPromises();

        expect(rows(wrapper)[0]).toEqual({ name: 'North bed', x: '100', y: '7', rotated: false });
        expect(previewPlots(wrapper)[0]).toEqual(['North bed', 100, 7, 96, 48]);
    });

    it("turns a plot from the preview's menu, keeping it inside the map", async () => {
        const { wrapper } = await mountPage();
        await wrapper.find('input[aria-label="North bed from the north"]').setValue('300');

        wrapper.findComponent(GardenMapDrawing).vm.$emit('turn', 'plot-1');
        await flushPromises();

        // Turned, the bed is 96 deep, and the map 360
        expect(rows(wrapper)[0]).toEqual({ name: 'North bed', x: '24', y: '264', rotated: true });
        expect(previewPlots(wrapper)[0]).toEqual(['North bed', 24, 264, 48, 96]);
    });

    it("turns a plot with the table's switch the same way", async () => {
        const { wrapper } = await mountPage();
        await wrapper.find('input[aria-label="North bed from the north"]').setValue('300');

        await wrapper.find('input[aria-label="Rotate North bed"]').setValue(true);
        await flushPromises();

        expect(rows(wrapper)[0]).toEqual({ name: 'North bed', x: '24', y: '264', rotated: true });
    });

    it("withholds the turn of a plot that, turned, wouldn't fit the map", async () => {
        const { wrapper } = await mountPage();

        await wrapper.findAll('input[type="number"]')[1].setValue('60');
        await flushPromises();

        expect(wrapper.find('input[aria-label="Rotate North bed"]').attributes('disabled')).toBeDefined();
        wrapper.findComponent(GardenMapDrawing).vm.$emit('turn', 'plot-1');
        await flushPromises();
        expect(rows(wrapper)[0].rotated).toBe(false);
    });

    it("removes a plot from the preview's menu", async () => {
        const { wrapper } = await mountPage();

        wrapper.findComponent(GardenMapDrawing).vm.$emit('remove', 'plot-1');
        await flushPromises();

        expect(rows(wrapper).map(row => row.name)).toEqual(['Fig']);
    });

    it("doesn't hold a typed place inside the map", async () => {
        const { wrapper } = await mountPage();

        await wrapper.find('input[aria-label="North bed from the west"]').setValue('450');
        await flushPromises();

        expect(previewPlots(wrapper)[0]).toEqual(['North bed', 450, 36, 96, 48]);
    });

    describe('layout problems', () => {
        const outlined = wrapper => wrapper.findComponent(GardenMapDrawing).props('problemPlotIds');
        const inWords = wrapper => wrapper.find('.layout-problems');

        it('finds none in the map as saved', async () => {
            const { wrapper } = await mountPage();

            expect(outlined(wrapper)).toEqual([]);
            expect(inWords(wrapper).exists()).toBe(false);
        });

        it('outlines both plots of an overlap, and names them under the preview', async () => {
            const { wrapper } = await mountPage();

            // At the corner, under the bed's west end
            await addPlot(wrapper, 'plot-3');

            expect(outlined(wrapper)).toEqual(['plot-1', 'plot-3']);
            expect(inWords(wrapper).text()).toBe('Plots "North bed" and "Lettuce bed" overlap');
        });

        it('counts an inactive plot', async () => {
            const { wrapper } = await mountPage();

            await addPlot(wrapper, 'plot-4');

            expect(outlined(wrapper)).toEqual(['plot-1', 'plot-4']);
        });

        it("outlines and names a plot typed past the map's edge", async () => {
            const { wrapper } = await mountPage();

            await wrapper.find('input[aria-label="North bed from the west"]').setValue('450');
            await flushPromises();

            expect(outlined(wrapper)).toEqual(['plot-1']);
            expect(inWords(wrapper).text()).toBe('Plot "North bed" does not fit on the map');
        });

        it('clears once a drag moves the plot apart', async () => {
            const { wrapper } = await mountPage();
            await addPlot(wrapper, 'plot-3');

            wrapper.findComponent(GardenMapDrawing).vm.$emit('move', 'plot-3', { x: 200, y: 200 });
            await flushPromises();

            expect(outlined(wrapper)).toEqual([]);
            expect(inWords(wrapper).exists()).toBe(false);
        });

        it("doesn't check a plot whose place is half typed", async () => {
            const { wrapper } = await mountPage();
            await wrapper.find('input[aria-label="North bed from the west"]').setValue('');

            await addPlot(wrapper, 'plot-3');

            expect(outlined(wrapper)).toEqual([]);
        });

        it('leaves Save to the service', async () => {
            const { wrapper } = await mountPage();

            await addPlot(wrapper, 'plot-3');

            expect(save(wrapper).attributes('disabled')).toBeUndefined();
        });
    });

    it.each([
        ['a blank place', wrapper => wrapper.find('input[aria-label="Fig from the north"]').setValue('')],
        ['a place west of the map', wrapper => wrapper.find('input[aria-label="Fig from the north"]').setValue('-1')],
        ['no name', wrapper => inputLabelled(wrapper, 'Name').setValue('  ')],
    ])('withholds Save with %s', async (_, change) => {
        const { wrapper } = await mountPage();
        expect(save(wrapper).attributes('disabled')).toBeUndefined();

        await change(wrapper);
        await flushPromises();

        expect(save(wrapper).attributes('disabled')).toBeDefined();
    });

    it('saves the map and its whole layout, then goes back to the map', async () => {
        const { wrapper, maps, router } = await mountPage();
        await addPlot(wrapper, 'plot-3');
        await wrapper.find('button[aria-label="Remove North bed"]').trigger('click');

        await save(wrapper).trigger('click');
        await flushPromises();

        expect(maps.updateMap).toHaveBeenCalledWith('map-1', {
            name: 'Back garden', description: 'Behind the house', lengthInInches: 480, widthInInches: 360,
            plots: [
                { plotId: 'plot-2', x: 300, y: 120, rotated: true },
                { plotId: 'plot-3', x: 0, y: 0, rotated: false },
            ],
        });
        expect(router.push).toHaveBeenCalledWith('/dashboard/maps/map-1');
    });

    it("stays, with what was entered, and gives the service's reason, when the save is refused", async () => {
        const { wrapper, maps, router } = await mountPage();
        maps.updateMap.mockRejectedValue(apiError(400, serviceErrorBody(400, 'Plots "North bed" and "Lettuce bed" overlap')));
        await addPlot(wrapper, 'plot-3');

        await save(wrapper).trigger('click');
        await flushPromises();

        expect(router.push).not.toHaveBeenCalled();
        expect(wrapper.find('.save-error').text()).toBe('Plots "North bed" and "Lettuce bed" overlap');
        expect(rows(wrapper).map(row => row.name)).toEqual(['North bed', 'Fig', 'Lettuce bed']);
    });

    it('cancels back to the map', async () => {
        const { wrapper } = await mountPage();

        expect(linkPaths(wrapper)).toContain('/dashboard/maps/map-1');
    });

    it("shows nothing of another map the store holds, only the load error", async () => {
        const { wrapper } = await mountPage({
            mapId: 'no-such-map',
            state: { mapLoadError: 'Map not found' },
        });

        expect(wrapper.find('h1').exists()).toBe(false);
        expect(wrapper.find('.map-layout').exists()).toBe(false);
        expect(loadErrorsShown(wrapper)).toEqual(['Map not found']);
    });
});

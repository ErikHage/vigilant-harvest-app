import { flushPromises } from '@vue/test-utils';
import { FrSelect } from '@feral-auth/vue-components';
import GardenMapDrawing from '@/components/maps/GardenMapDrawing.vue';
import { mapColours } from '@/utils/maps';
import { rgbOf } from '../../../helpers/colours';
import { mountWithPlugins } from '../../../helpers/mount';
import { aMapWithPlots, aPlacedPlot } from '../../../helpers/maps';

const north = aPlacedPlot();
const fig = aPlacedPlot({
    plotId: 'plot-2', friendlyName: 'Fig', plotType: 'Tree', isActive: false, rotated: true,
    x: 300, y: 120, lengthOnMap: 36, widthOnMap: 60,
});

function mountDrawing(map = aMapWithPlots({}, [north, fig]), props = {}) {
    return mountWithPlugins(GardenMapDrawing, { props: { map, ...props }, attachTo: document.body });
}

// An editable drawing at two screen pixels to an inch. jsdom lays nothing
// out, so the drawing's own scale is stood in for. A move is applied to
// the map, as the edit page does
function mountEditable(map = aMapWithPlots({}, [north, fig])) {
    const wrapper = mountDrawing(map, {
        editable: true,
        onMove: (plotId, to) => wrapper.setProps({
            map: { ...wrapper.props('map'), plots: wrapper.props('map').plots.map(plot => (plot.plotId === plotId ? { ...plot, ...to } : plot)) },
        }),
    });
    wrapper.find('svg').element.getScreenCTM = () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 });
    return wrapper;
}

// A pointer event, as jsdom has no PointerEvent
function pointer(type, { clientX = 0, clientY = 0, pointerId = 1, pointerType = 'mouse', button = 0 } = {}) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    return Object.assign(event, { clientX, clientY, pointerId, pointerType, button });
}

// Presses on a plot at 100, 100 on the screen, then follows the pointer
// on the window, as the drawing does
async function press(wrapper, name, options = {}) {
    plotNamed(wrapper, name).element.dispatchEvent(pointer('pointerdown', { clientX: 100, clientY: 100, ...options }));
    await flushPromises();
}
async function moveTo(clientX, clientY, options = {}) {
    window.dispatchEvent(pointer('pointermove', { clientX, clientY, ...options }));
    await flushPromises();
}
async function release(wrapper, name) {
    window.dispatchEvent(pointer('pointerup', { clientX: 0, clientY: 0 }));
    await plotNamed(wrapper, name).trigger('click');
    await flushPromises();
}
const moves = wrapper => wrapper.emitted('move') ?? [];
const menu = () => document.querySelector('.map-plot-menu');
const menuItem = name => document.querySelector(`.map-plot-menu__${name}`);

const plotNamed = (wrapper, name) => wrapper.find(`g.map-plot[aria-label="${name}"]`);
const rectOf = (wrapper, name) => {
    const rect = plotNamed(wrapper, name).find('rect');
    return ['x', 'y', 'width', 'height'].map(attribute => Number(rect.attributes(attribute)));
};
// The card is teleported out of the drawing, to Vuetify's overlay container
const card = () => document.querySelector('.map-plot-card');

describe('GardenMapDrawing', () => {
    // jsdom has no layout: Vuetify asks what is under a menu's place
    beforeEach(() => {
        document.elementsFromPoint = () => [];
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('draws the map to scale, one unit an inch, with a margin', () => {
        const wrapper = mountDrawing();

        expect(wrapper.find('svg').attributes('viewBox')).toBe('-38.4 -38.4 556.8 436.8');
        const ground = wrapper.find('rect.map-ground');
        expect([ground.attributes('width'), ground.attributes('height')]).toEqual(['480', '360']);
    });

    it('places each plot at its corner, with its extents on the map', () => {
        const wrapper = mountDrawing();

        expect(rectOf(wrapper, 'North bed')).toEqual([24, 36, 96, 48]);
        // Turned: the service sends the turned extents, which the drawing takes as they are
        expect(rectOf(wrapper, 'Fig')).toEqual([300, 120, 36, 60]);
    });

    it('names each plot inside it, clipped to it', () => {
        const wrapper = mountDrawing();

        const label = plotNamed(wrapper, 'North bed').find('text');
        expect(label.findAll('tspan').map(line => line.text()).join(' ')).toBe('North bed');
        expect(label.attributes('clip-path')).toBe('url(#map-plot-clip-plot-1)');
        expect(wrapper.find('clipPath#map-plot-clip-plot-1 rect').attributes('width')).toBe('96');
    });

    // Each line a tspan, centred across the plot, the lines centred down it
    it("wraps a name too long for its plot, its lines centred in it", () => {
        const wrapper = mountDrawing(aMapWithPlots({}, [
            aPlacedPlot({ friendlyName: 'Tomatoes along the south fence', lengthOnMap: 48, widthOnMap: 60 }),
        ]));

        const lines = plotNamed(wrapper, 'Tomatoes along the south fence').findAll('tspan');
        expect(lines.length).toBeGreaterThan(1);
        expect(lines.map(line => line.text()).join(' ')).toBe('Tomatoes along the south fence');
        expect(lines.every(line => line.attributes('x') === String(24 + 48 / 2))).toBe(true);
        const ys = lines.map(line => Number(line.attributes('y')));
        expect((ys[0] + ys[ys.length - 1]) / 2).toBeCloseTo(36 + 60 / 2);
    });

    it('leaves out the name of a plot too shallow to hold it', () => {
        const wrapper = mountDrawing(aMapWithPlots({}, [aPlacedPlot({ widthOnMap: 2 })]));

        expect(plotNamed(wrapper, 'North bed').find('text').exists()).toBe(false);
    });

    it('fills each plot by its type, and marks an inactive one', () => {
        const wrapper = mountDrawing();

        expect(plotNamed(wrapper, 'North bed').find('rect').attributes('fill')).toBe('#bcaaa4');
        expect(plotNamed(wrapper, 'Fig').find('rect').attributes('fill')).toBe('#c8e6c9');
        expect(plotNamed(wrapper, 'North bed').classes()).not.toContain('map-plot--inactive');
        expect(plotNamed(wrapper, 'Fig').classes()).toContain('map-plot--inactive');
    });

    // The colours the unit tests of maps.js check for contrast
    it("draws in the map's own colours", () => {
        const wrapper = mountDrawing(undefined, { problemPlotIds: ['plot-1'] });
        const bed = plotNamed(wrapper, 'North bed');

        expect(wrapper.find('rect.map-ground').attributes('fill')).toBe(mapColours.ground);
        expect(wrapper.findAll('line.grid-line').map(line => line.attributes('stroke'))).toEqual(
            wrapper.findAll('line.grid-line').map(() => mapColours.gridLine));
        expect(wrapper.find('rect.map-edge').attributes('stroke')).toBe(mapColours.edge);
        expect(bed.find('rect').attributes('stroke')).toBe(mapColours.plotBorder);
        expect(bed.find('text').attributes('fill')).toBe(mapColours.plotName);
        expect(wrapper.find('rect.map-plot-outline').attributes('stroke')).toBe(mapColours.problemOutline);
        expect(wrapper.findAll('.map-legend__swatch').map(swatch => swatch.element.style.borderColor)).toEqual(
            ['Raised Bed', 'Tree', 'Inactive'].map(() => rgbOf(mapColours.plotBorder)));
    });

    it('keys the types on the map, and inactive, in a legend', () => {
        const wrapper = mountDrawing();

        expect(wrapper.findAll('.map-legend__entry').map(entry => entry.text())).toEqual(['Raised Bed', 'Tree', 'Inactive']);
    });

    it('has no legend with no plots', () => {
        const wrapper = mountDrawing(aMapWithPlots({}, []));

        expect(wrapper.find('.map-legend').exists()).toBe(false);
        expect(wrapper.findAll('g.map-plot')).toHaveLength(0);
    });

    describe('outlines', () => {
        const outlines = wrapper => wrapper.findAll('rect.map-plot-outline');
        const boxOf = outline => ['x', 'y', 'width', 'height'].map(attribute => Number(outline.attributes(attribute)));

        it('outlines no plot by default', () => {
            const wrapper = mountDrawing();

            expect(outlines(wrapper)).toHaveLength(0);
            expect(wrapper.findAll('g.map-plot--problem')).toHaveLength(0);
        });

        it('outlines each plot it is given, over every plot and the map\'s edge', () => {
            const wrapper = mountDrawing(undefined, { problemPlotIds: ['plot-1'] });

            expect(plotNamed(wrapper, 'North bed').classes()).toContain('map-plot--problem');
            expect(plotNamed(wrapper, 'Fig').classes()).not.toContain('map-plot--problem');
            expect(outlines(wrapper).map(boxOf)).toEqual([rectOf(wrapper, 'North bed')]);
            // Drawn after the plots and the edge, so on top of them
            const drawn = [...wrapper.find('svg').element.children];
            expect(drawn.indexOf(outlines(wrapper)[0].element)).toBeGreaterThan(drawn.indexOf(wrapper.find('rect.map-edge').element));
        });

        it("dashes an inactive plot's outline", () => {
            const wrapper = mountDrawing(undefined, { problemPlotIds: ['plot-1', 'plot-2'] });

            expect(outlines(wrapper).map(outline => outline.classes().includes('map-plot-outline--inactive'))).toEqual([false, true]);
        });

        it('moves the outline with a dragged plot', async () => {
            const wrapper = mountEditable();
            await wrapper.setProps({ problemPlotIds: ['plot-1'] });

            await press(wrapper, 'North bed');
            await moveTo(120, 90);

            expect(outlines(wrapper).map(boxOf)).toEqual([[34, 31, 96, 48]]);
        });
    });

    it("marks the map's size on its top and left edges, and north", () => {
        const wrapper = mountDrawing(aMapWithPlots({ lengthInInches: 150, widthInInches: 36 }, []));

        expect(wrapper.find('.map-size--length').text()).toBe(`12' 6"`);
        expect(wrapper.find('.map-size--width').text()).toBe("3'");
        expect(wrapper.find('.map-north').text()).toContain('N');
    });

    describe('grid', () => {
        const gridSelect = wrapper => wrapper.findComponent(FrSelect);
        const choose = async (wrapper, value) => {
            gridSelect(wrapper).vm.$emit('update:modelValue', value);
            await flushPromises();
        };
        const verticalsAt = wrapper => wrapper.findAll('line.grid-line').map(line => line.attributes('x1')).filter(x => x !== '0').map(Number);
        const key = wrapper => wrapper.find('.map-grid-key').text();

        // A map 40' by 20' gets 1' squares by default
        const fortyByTwenty = () => mountDrawing(aMapWithPlots({ lengthInInches: 480, widthInInches: 240 }, []));

        it("draws a line every foot on a 40' map, stronger every ten feet, and says so", () => {
            const wrapper = fortyByTwenty();

            expect(wrapper.findAll('line.grid-line')).toHaveLength(39 + 19);
            expect(wrapper.findAll('line.grid-line--major')).toHaveLength(3 + 1);
            expect(key(wrapper)).toBe(`Grid: 1' squares, a stronger line every 10'`);
        });

        it("chooses the spacing from the map's size", () => {
            const wrapper = mountDrawing(aMapWithPlots({ lengthInInches: 132, widthInInches: 24 }, []));

            expect(verticalsAt(wrapper).slice(0, 3)).toEqual([6, 12, 18]);
            expect(key(wrapper)).toBe(`Grid: 6" squares, a stronger line every 5'`);
        });

        it('offers Auto, saying what it gives the map, then each spacing', () => {
            const wrapper = fortyByTwenty();

            expect(gridSelect(wrapper).props('label')).toBe('Grid');
            expect(gridSelect(wrapper).props('options').map(item => item.title)).toEqual([`Auto (1')`, '6"', "1'", "2'", "5'", "10'"]);
        });

        it('redraws the grid and its key at the spacing chosen, and back at Auto', async () => {
            const wrapper = fortyByTwenty();

            await choose(wrapper, 60);
            expect(verticalsAt(wrapper).slice(0, 7)).toEqual([60, 120, 180, 240, 300, 360, 420]);
            expect(wrapper.findAll('line.grid-line--major')).toHaveLength(0);
            expect(key(wrapper)).toBe(`Grid: 5' squares, a stronger line every 50'`);

            await choose(wrapper, 'auto');
            expect(verticalsAt(wrapper).slice(0, 2)).toEqual([12, 24]);
            expect(key(wrapper)).toBe(`Grid: 1' squares, a stronger line every 10'`);
        });

        it('keys the grid on a map with no plots, and no legend', () => {
            const wrapper = mountDrawing(aMapWithPlots({}, []));

            expect(wrapper.find('.map-legend').exists()).toBe(false);
            expect(wrapper.find('.map-grid-key').exists()).toBe(true);
        });
    });

    it("shows a plot's card while the pointer is on it", async () => {
        const wrapper = mountDrawing();

        await plotNamed(wrapper, 'Fig').trigger('pointerenter', { pointerType: 'mouse' });
        await flushPromises();

        expect(card().textContent).toContain('Fig');
        expect([...card().querySelectorAll('.map-plot-card__line')].map(line => line.textContent)).toEqual([
            'Tree', `3' × 5' on the map`, `25' from the west edge, 10' from the north edge`, 'Rotated', 'Inactive',
        ]);

        await plotNamed(wrapper, 'Fig').trigger('pointerleave', { pointerType: 'mouse' });
        await flushPromises();
        expect(card()).toBeNull();
    });

    // A touch screen has no hover: after a tap the browser sends a leave,
    // which must not hide the card the tap showed
    it("ignores a touch's own enter and leave", async () => {
        const wrapper = mountDrawing();

        await plotNamed(wrapper, 'Fig').trigger('pointerenter', { pointerType: 'touch' });
        await flushPromises();
        expect(card()).toBeNull();

        await plotNamed(wrapper, 'Fig').trigger('click');
        await plotNamed(wrapper, 'Fig').trigger('pointerleave', { pointerType: 'touch' });
        await flushPromises();
        expect(card().textContent).toContain('Fig');
    });

    it('shows the card on a tap, and hides it on a tap elsewhere on the map', async () => {
        const wrapper = mountDrawing();

        await plotNamed(wrapper, 'North bed').trigger('click');
        await flushPromises();
        expect(card().textContent).toContain('North bed');

        await wrapper.find('svg').trigger('click');
        await flushPromises();
        expect(card()).toBeNull();
    });

    describe('editable', () => {
        it('drags a plot by the pointer\'s travel, in inches', async () => {
            const wrapper = mountEditable();

            await press(wrapper, 'North bed');
            await moveTo(120, 90);

            expect(moves(wrapper).at(-1)).toEqual(['plot-1', { x: 34, y: 31 }]);
        });

        it('moves it a whole inch at a time', async () => {
            const wrapper = mountEditable();

            await press(wrapper, 'North bed');
            await moveTo(103, 100);
            await moveTo(104.8, 100);

            // 1.5 inches, then 2.4
            expect(moves(wrapper).map(([, to]) => to)).toEqual([{ x: 26, y: 36 }]);
        });

        it('keeps it inside the map', async () => {
            const wrapper = mountEditable();

            await press(wrapper, 'North bed');
            await moveTo(2000, -2000);

            // The map is 480 by 360, the bed 96 by 48
            expect(moves(wrapper).at(-1)).toEqual(['plot-1', { x: 384, y: 0 }]);
        });

        it('takes less than an inch of travel as a click, which shows the card', async () => {
            const wrapper = mountEditable();

            await press(wrapper, 'North bed');
            await moveTo(101.5, 101.5);
            await release(wrapper, 'North bed');

            expect(moves(wrapper)).toEqual([]);
            expect(card().textContent).toContain('North bed');
        });

        it('shows no card for the click that ends a drag, and hides the one showing', async () => {
            const wrapper = mountEditable();
            await plotNamed(wrapper, 'Fig').trigger('pointerenter', { pointerType: 'mouse' });
            await flushPromises();
            expect(card().textContent).toContain('Fig');

            await press(wrapper, 'North bed');
            await moveTo(120, 100);
            expect(card()).toBeNull();
            await release(wrapper, 'North bed');

            expect(card()).toBeNull();
        });

        it('draws the dragged plot on top', async () => {
            const wrapper = mountEditable();
            const order = () => wrapper.findAll('g.map-plot').map(each => each.attributes('aria-label'));
            expect(order()).toEqual(['North bed', 'Fig']);

            await press(wrapper, 'North bed');
            await moveTo(120, 100);

            expect(order()).toEqual(['Fig', 'North bed']);
        });

        it('puts the plot back where it started on Escape, and ends the drag', async () => {
            const wrapper = mountEditable();
            await press(wrapper, 'North bed');
            await moveTo(120, 100);

            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            await moveTo(140, 100);

            expect(moves(wrapper).at(-1)).toEqual(['plot-1', { x: 24, y: 36 }]);
        });

        it('puts the plot back where it started when the browser cancels the pointer', async () => {
            const wrapper = mountEditable();
            await press(wrapper, 'North bed');
            await moveTo(120, 100);

            window.dispatchEvent(pointer('pointercancel'));
            await flushPromises();
            await moveTo(140, 100);

            expect(moves(wrapper).at(-1)).toEqual(['plot-1', { x: 24, y: 36 }]);
        });

        it('stops following the pointer once it is released', async () => {
            const wrapper = mountEditable();
            await press(wrapper, 'North bed');
            await release(wrapper, 'North bed');

            await moveTo(140, 100);

            expect(moves(wrapper)).toEqual([]);
        });

        it("doesn't drag with a mouse's other buttons", async () => {
            const wrapper = mountEditable();

            await press(wrapper, 'North bed', { button: 2 });
            await moveTo(140, 100);

            expect(moves(wrapper)).toEqual([]);
        });

        it('drags with a touch', async () => {
            const wrapper = mountEditable();

            await press(wrapper, 'North bed', { pointerType: 'touch' });
            await moveTo(120, 100, { pointerType: 'touch' });

            expect(moves(wrapper).at(-1)).toEqual(['plot-1', { x: 34, y: 36 }]);
        });

        it('opens a menu on a right-click, in place of the browser\'s, to turn or remove the plot', async () => {
            const wrapper = mountEditable();

            const event = pointer('contextmenu', { clientX: 50, clientY: 60 });
            plotNamed(wrapper, 'North bed').element.dispatchEvent(event);
            await flushPromises();

            expect(event.defaultPrevented).toBe(true);
            expect(menuItem('turn').textContent).toBe('Rotate');
            menuItem('turn').click();
            await flushPromises();
            expect(wrapper.emitted('turn')).toEqual([['plot-1']]);

            plotNamed(wrapper, 'North bed').element.dispatchEvent(pointer('contextmenu'));
            await flushPromises();
            menuItem('remove').click();
            await flushPromises();
            expect(wrapper.emitted('remove')).toEqual([['plot-1']]);
        });

        it('offers to turn a turned plot back', async () => {
            const wrapper = mountEditable();

            plotNamed(wrapper, 'Fig').element.dispatchEvent(pointer('contextmenu'));
            await flushPromises();

            expect(menuItem('turn').textContent).toBe('Unrotate');
        });

        it("withholds the turn of a plot that, turned, wouldn't fit the map", async () => {
            const wrapper = mountEditable(aMapWithPlots({ lengthInInches: 100, widthInInches: 50 }, [aPlacedPlot({ x: 0, y: 0 })]));

            plotNamed(wrapper, 'North bed').element.dispatchEvent(pointer('contextmenu'));
            await flushPromises();

            expect(menuItem('turn').classList).toContain('v-list-item--disabled');
        });
    });

    describe('not editable', () => {
        it("doesn't drag", async () => {
            const wrapper = mountDrawing();
            wrapper.find('svg').element.getScreenCTM = () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 });

            await press(wrapper, 'North bed');
            await moveTo(140, 100);

            expect(moves(wrapper)).toEqual([]);
        });

        it("leaves a right-click to the browser", async () => {
            const wrapper = mountDrawing();

            const event = pointer('contextmenu');
            plotNamed(wrapper, 'North bed').element.dispatchEvent(event);
            await flushPromises();

            expect(event.defaultPrevented).toBe(false);
            expect(menu()).toBeNull();
        });
    });
});

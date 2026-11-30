import { flushPromises } from '@vue/test-utils';
import GardenMapDrawing from '@/components/maps/GardenMapDrawing.vue';
import { mountWithPlugins } from '../../../helpers/mount';
import { aMapWithPlots, aPlacedPlot } from '../../../helpers/maps';

const north = aPlacedPlot();
const fig = aPlacedPlot({
    plotId: 'plot-2', friendlyName: 'Fig', plotType: 'Tree', isActive: false, rotated: true,
    x: 300, y: 120, lengthOnMap: 36, widthOnMap: 60,
});

function mountDrawing(map = aMapWithPlots({}, [north, fig])) {
    return mountWithPlugins(GardenMapDrawing, { props: { map }, attachTo: document.body });
}

const plotNamed = (wrapper, name) => wrapper.find(`g.map-plot[aria-label="${name}"]`);
const rectOf = (wrapper, name) => {
    const rect = plotNamed(wrapper, name).find('rect');
    return ['x', 'y', 'width', 'height'].map(attribute => Number(rect.attributes(attribute)));
};
// The card is teleported out of the drawing, to Vuetify's overlay container
const card = () => document.querySelector('.map-plot-card');

describe('GardenMapDrawing', () => {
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
        expect(label.text()).toBe('North bed');
        expect(label.attributes('clip-path')).toBe('url(#map-plot-clip-plot-1)');
        expect(wrapper.find('clipPath#map-plot-clip-plot-1 rect').attributes('width')).toBe('96');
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

    it('keys the types on the map, and inactive, in a legend', () => {
        const wrapper = mountDrawing();

        expect(wrapper.findAll('.map-legend__entry').map(entry => entry.text())).toEqual(['Raised Bed', 'Tree', 'Inactive']);
    });

    it('has no legend with no plots', () => {
        const wrapper = mountDrawing(aMapWithPlots({}, []));

        expect(wrapper.find('.map-legend').exists()).toBe(false);
        expect(wrapper.findAll('g.map-plot')).toHaveLength(0);
    });

    it("marks the map's size on its top and left edges, and north", () => {
        const wrapper = mountDrawing(aMapWithPlots({ lengthInInches: 150, widthInInches: 36 }, []));

        expect(wrapper.find('.map-size--length').text()).toBe(`12' 6"`);
        expect(wrapper.find('.map-size--width').text()).toBe("3'");
        expect(wrapper.find('.map-north').text()).toContain('N');
    });

    it('draws a grid line every foot, stronger every ten feet', () => {
        const wrapper = mountDrawing(aMapWithPlots({ lengthInInches: 132, widthInInches: 24 }, []));

        expect(wrapper.findAll('line.grid-line')).toHaveLength(10 + 1);
        expect(wrapper.findAll('line.grid-line--major')).toHaveLength(1);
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
});

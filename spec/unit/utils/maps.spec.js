import {
    colourOf, describePlot, dragTo, drawingScale, footprintOf, gridLines, keepInside, labelSize, legendOf, otherPlotTypeColour,
    plotTypeColours, turnInside,
} from '@/utils/maps';
import { aPlacedPlot } from '../../helpers/maps';

describe('footprintOf', () => {
    const plot = { lengthInInches: 96, widthInInches: 48 };

    it("is a plot's length west to east and its width north to south", () => {
        expect(footprintOf(plot, false)).toEqual({ lengthOnMap: 96, widthOnMap: 48 });
    });

    it('swaps them for a turned plot', () => {
        expect(footprintOf(plot, true)).toEqual({ lengthOnMap: 48, widthOnMap: 96 });
    });
});

// A map 10' by 5', and a bed 8' by 4' on it
const tenByFive = { lengthInInches: 120, widthInInches: 60 };
const bed = { x: 0, y: 0, lengthOnMap: 96, widthOnMap: 48 };

describe('keepInside', () => {
    it('leaves a plot inside the map where it is', () => {
        expect(keepInside({ ...bed, x: 10, y: 5 }, tenByFive)).toEqual({ x: 10, y: 5 });
    });

    it('lets a plot touch each edge', () => {
        expect(keepInside({ ...bed, x: 24, y: 12 }, tenByFive)).toEqual({ x: 24, y: 12 });
    });

    it('moves a plot past the east and south edges back to them', () => {
        expect(keepInside({ ...bed, x: 30, y: 13 }, tenByFive)).toEqual({ x: 24, y: 12 });
    });

    it('moves a plot past the west and north edges back to them', () => {
        expect(keepInside({ ...bed, x: -5, y: -1 }, tenByFive)).toEqual({ x: 0, y: 0 });
    });

    it('holds a plot larger than the map at 0 on that side', () => {
        expect(keepInside({ ...bed, x: 3, y: 4, lengthOnMap: 130 }, tenByFive)).toEqual({ x: 0, y: 4 });
    });
});

describe('dragTo', () => {
    const start = { x: 10, y: 5 };

    it("moves the plot's corner by the pointer's travel", () => {
        expect(dragTo(bed, start, { x: 4, y: -2 }, tenByFive)).toEqual({ x: 14, y: 3 });
    });

    it('moves it to the nearest whole inch', () => {
        expect(dragTo(bed, start, { x: 2.4, y: 2.6 }, tenByFive)).toEqual({ x: 12, y: 8 });
        expect(dragTo(bed, start, { x: -0.4, y: -0.6 }, tenByFive)).toEqual({ x: 10, y: 4 });
    });

    it('keeps it inside the map', () => {
        expect(dragTo(bed, start, { x: 500, y: -500 }, tenByFive)).toEqual({ x: 24, y: 0 });
    });

    // A plot typed, or left by a smaller map, past the edge
    it('pulls a plot already past the edge back inside on its first move', () => {
        expect(dragTo(bed, { x: 60, y: 30 }, { x: 1, y: 0 }, tenByFive)).toEqual({ x: 24, y: 12 });
    });
});

describe('turnInside', () => {
    it("swaps the plot's extents and flips its turn, keeping its corner", () => {
        expect(turnInside({ ...bed, x: 10, y: 5, rotated: false }, { lengthInInches: 120, widthInInches: 120 })).toEqual({
            x: 10, y: 5, lengthOnMap: 48, widthOnMap: 96, rotated: true,
        });
    });

    it('turns a turned plot back', () => {
        const turned = { x: 0, y: 0, lengthOnMap: 48, widthOnMap: 96, rotated: true };

        expect(turnInside(turned, tenByFive)).toEqual({ x: 0, y: 0, lengthOnMap: 96, widthOnMap: 48, rotated: false });
    });

    it('moves the turned plot back inside the map, as little as it can', () => {
        const square = { lengthInInches: 120, widthInInches: 120 };

        expect(turnInside({ ...bed, x: 20, y: 60, rotated: false }, square)).toMatchObject({ x: 20, y: 24 });
    });

    it('is null when the turned plot is longer or wider than the map', () => {
        expect(turnInside({ ...bed, rotated: false }, tenByFive)).toBeNull();
    });
});

describe('gridLines', () => {
    it('draws a line every foot inside the map, but not on its edges', () => {
        const { vertical, horizontal } = gridLines(36, 24);

        expect(vertical.map(line => line.at)).toEqual([12, 24]);
        expect(horizontal.map(line => line.at)).toEqual([12]);
    });

    it('marks every tenth foot as major', () => {
        const { vertical } = gridLines(250, 12);

        expect(vertical.filter(line => line.major).map(line => line.at)).toEqual([120, 240]);
        expect(vertical).toHaveLength(20);
    });

    it('draws none on a map a foot or less across', () => {
        expect(gridLines(12, 6)).toEqual({ vertical: [], horizontal: [] });
    });
});

describe('drawingScale', () => {
    it('frames the map in a margin and a text size in proportion to its larger side', () => {
        const { margin, fontSize, viewBox } = drawingScale(500, 100);

        expect(margin).toBe(40);
        expect(fontSize).toBeCloseTo(17.5);
        expect(viewBox).toBe('-40 -40 580 180');
    });
});

describe('labelSize', () => {
    it("is the drawing's text size for a plot deep enough", () => {
        expect(labelSize(aPlacedPlot({ widthOnMap: 48 }), 10)).toBe(10);
    });

    it('shrinks to half the depth of a shallow plot', () => {
        expect(labelSize(aPlacedPlot({ widthOnMap: 12 }), 10)).toBe(6);
    });

    it('is none when it would be too small to read', () => {
        expect(labelSize(aPlacedPlot({ widthOnMap: 6 }), 10)).toBe(0);
        expect(labelSize(aPlacedPlot({ widthOnMap: 0 }), 10)).toBe(0);
    });
});

describe('colourOf and legendOf', () => {
    it('fills each known type in its own colour, and any other in one colour', () => {
        const colours = Object.values(plotTypeColours);

        expect(new Set(colours).size).toBe(4);
        expect(colourOf('Tree')).toBe(plotTypeColours.Tree);
        expect(colourOf('Greenhouse')).toBe(otherPlotTypeColour);
    });

    it('lists each type on the map once, the known ones in order, then the others', () => {
        const plots = ['Tree', 'Greenhouse', 'Bed', 'Tree', 'Arbor'].map(plotType => aPlacedPlot({ plotType }));

        expect(legendOf(plots).map(entry => entry.type)).toEqual(['Bed', 'Tree', 'Arbor', 'Greenhouse']);
    });

    it('is empty for a map with no plots', () => {
        expect(legendOf([])).toEqual([]);
    });
});

describe('describePlot', () => {
    it("gives a plot's type, its size on the map and its place from the north-west corner", () => {
        expect(describePlot(aPlacedPlot({ x: 30, y: 0, lengthOnMap: 96, widthOnMap: 48 }))).toEqual([
            'Raised Bed',
            `8' × 4' on the map`,
            `2' 6" from the west edge, 0" from the north edge`,
        ]);
    });

    it('says when a plot is turned, or inactive', () => {
        expect(describePlot(aPlacedPlot({ rotated: true, isActive: false })).slice(3)).toEqual(['Rotated', 'Inactive']);
    });
});

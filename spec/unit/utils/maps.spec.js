import {
    autoGridSpacing, colourOf, describeLayoutProblems, describePlot, dragTo, drawingScale, findLayoutProblems, fitsWithin, footprintOf,
    gridKey, gridLines, gridSpacings, keepInside, labelOf, legendOf, mapColours, otherPlotTypeColour, overlaps, plotsWithProblems, wrapWords,
    plotTypeColours, turnInside,
} from '@/utils/maps';
import { contrastRatio } from '../../helpers/colours';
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

// The layout rule's cases are vigilant-harvest-service's, from
// test/unit/services/maps/map-geometry.spec.ts, so the two copies agree

// A placed plot by its corner and its extents: x, y, length on x, width on y
const box = (x, y, lengthOnMap, widthOnMap) => ({ x, y, lengthOnMap, widthOnMap });
const placed = (plotId, footprint) => ({ plotId, ...footprint });
const hundredByFifty = { lengthInInches: 100, widthInInches: 50 };

describe('overlaps', () => {
    const a = box(0, 0, 10, 10);

    it.each([
        ['is the same rectangle', box(0, 0, 10, 10)],
        ['covers part of it', box(5, 5, 10, 10)],
        ['lies fully inside it', box(2, 2, 3, 3)],
        ['contains it', box(-5, -5, 20, 20)],
        ['crosses it as a bar', box(4, -5, 2, 20)],
        ['covers one inch of it', box(9, 9, 10, 10)],
        // As the service's code does, not as its changelog says: a plot with
        // no area still overlaps a plot it lies inside
        ['is 0 inches across, inside it', box(5, 2, 0, 5)],
        ['is 0 inches on each side, inside it', box(5, 5, 0, 0)],
    ])('is true when the other rectangle %s', (_, b) => {
        expect(overlaps(a, b)).toBe(true);
        expect(overlaps(b, a)).toBe(true);
    });

    it.each([
        ['shares the east edge', box(10, 0, 10, 10)],
        ['shares the south edge', box(0, 10, 10, 10)],
        ['shares the west edge', box(-10, 0, 10, 10)],
        ['shares the north edge', box(0, -10, 10, 10)],
        ['touches only a corner', box(10, 10, 10, 10)],
        ['is apart on x', box(20, 0, 10, 10)],
        ['is apart on y', box(0, 20, 10, 10)],
        ['lines up on x but is apart on y', box(2, 15, 3, 3)],
        ['is 0 inches across, on its east edge', box(10, 2, 0, 5)],
    ])('is false when the other rectangle %s', (_, b) => {
        expect(overlaps(a, b)).toBe(false);
        expect(overlaps(b, a)).toBe(false);
    });
});

describe('fitsWithin', () => {
    it.each([
        ['fills the map', box(0, 0, 100, 50)],
        ['touches the east and south edges', box(90, 40, 10, 10)],
        ['is in the middle', box(40, 20, 10, 10)],
    ])('is true for a plot that %s', (_, plot) => {
        expect(fitsWithin(plot, hundredByFifty)).toBe(true);
    });

    it.each([
        ['starts west of the map', box(-1, 0, 10, 10)],
        ['starts north of the map', box(0, -1, 10, 10)],
        ['goes past the east edge', box(91, 0, 10, 10)],
        ['goes past the south edge', box(0, 41, 10, 10)],
        ['is longer than the map', box(0, 0, 101, 10)],
    ])('is false for a plot that %s', (_, plot) => {
        expect(fitsWithin(plot, hundredByFifty)).toBe(false);
    });
});

describe('findLayoutProblems', () => {
    it('finds nothing in an empty layout', () => {
        expect(findLayoutProblems(hundredByFifty, [])).toEqual({ outOfBounds: [], overlapping: [] });
    });

    it('finds nothing in plots that only share edges', () => {
        expect(findLayoutProblems(hundredByFifty, [
            placed('west', box(0, 0, 50, 50)),
            placed('north-east', box(50, 0, 50, 25)),
            placed('south-east', box(50, 25, 50, 25)),
        ])).toEqual({ outOfBounds: [], overlapping: [] });
    });

    it('names every plot out of bounds, in the order given', () => {
        const problems = findLayoutProblems(hundredByFifty, [
            placed('east', box(95, 0, 10, 10)),
            placed('inside', box(0, 0, 10, 10)),
            placed('south', box(0, 45, 10, 10)),
        ]);

        expect(problems.outOfBounds).toEqual(['east', 'south']);
    });

    it('names every overlapping pair once, in the order given', () => {
        const problems = findLayoutProblems(hundredByFifty, [
            placed('a', box(0, 0, 20, 20)),
            placed('b', box(10, 10, 20, 20)),
            placed('c', box(70, 0, 10, 10)),
            placed('d', box(15, 15, 2, 2)),
        ]);

        expect(problems).toEqual({ outOfBounds: [], overlapping: [['a', 'b'], ['a', 'd'], ['b', 'd']] });
    });

    it('finds both kinds of problem at once', () => {
        expect(findLayoutProblems(hundredByFifty, [
            placed('a', box(0, 0, 20, 20)),
            placed('b', box(10, 10, 20, 20)),
            placed('c', box(90, 0, 20, 10)),
        ])).toEqual({ outOfBounds: ['c'], overlapping: [['a', 'b']] });
    });
});

describe('plotsWithProblems', () => {
    it('is every plot past the edge or in an overlap, each once', () => {
        expect(plotsWithProblems({ outOfBounds: ['c', 'a'], overlapping: [['a', 'b'], ['a', 'd']] })).toEqual(['c', 'a', 'b', 'd']);
    });

    it('is none for a layout with no problems', () => {
        expect(plotsWithProblems({ outOfBounds: [], overlapping: [] })).toEqual([]);
    });
});

describe('describeLayoutProblems', () => {
    const names = { a: 'North bed', b: 'Lettuce', c: 'Fig' };

    it("names each plot past the edge, then each overlapping pair, in the service's words", () => {
        expect(describeLayoutProblems({ outOfBounds: ['c'], overlapping: [['a', 'b']] }, id => names[id])).toBe(
            'Plot "Fig" does not fit on the map. Plots "North bed" and "Lettuce" overlap',
        );
    });

    it('is empty for a layout with no problems', () => {
        expect(describeLayoutProblems({ outOfBounds: [], overlapping: [] }, id => names[id])).toBe('');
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

    it('spaces the lines as asked, every tenth line major', () => {
        const { vertical, horizontal } = gridLines(1300, 130, 60);

        expect(vertical.map(line => line.at)).toEqual([60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660, 720, 780, 840, 900,
            960, 1020, 1080, 1140, 1200, 1260]);
        expect(vertical.filter(line => line.major).map(line => line.at)).toEqual([600, 1200]);
        expect(horizontal.map(line => line.at)).toEqual([60, 120]);
    });

    it(`draws half-foot lines, major every 5'`, () => {
        const { vertical } = gridLines(66, 12, 6);

        expect(vertical.map(line => line.at)).toEqual([6, 12, 18, 24, 30, 36, 42, 48, 54, 60]);
        expect(vertical.filter(line => line.major).map(line => line.at)).toEqual([60]);
    });
});

describe('autoGridSpacing', () => {
    it(`offers 6", 1', 2', 5' and 10'`, () => {
        expect(gridSpacings).toEqual([6, 12, 24, 60, 120]);
    });

    it.each([
        [`a 30' map, at 60 squares`, 360, 120, 6],
        [`a map just over 30' long`, 361, 120, 12],
        [`a 40' by 20' map`, 480, 240, 12],
        [`a map 60' long, at 60 squares`, 720, 120, 12],
        [`a map just over 60' long`, 721, 120, 24],
        [`a map 60' wide and shorter long`, 120, 720, 12],
        [`a 100' map`, 1200, 600, 24],
        [`a 300' map`, 3600, 1200, 60],
        [`a 600' map`, 7200, 1200, 120],
        [`a map past 600'`, 9600, 1200, 120],
        [`a 2' map`, 24, 24, 6],
        ['a 30" map', 30, 12, 6],
    ])('gives %s the smallest spacing of at most 60 squares on its longer side', (_, length, width, spacing) => {
        expect(autoGridSpacing(length, width)).toBe(spacing);
    });
});

describe('gridKey', () => {
    it.each([
        [6, `Grid: 6" squares, a stronger line every 5'`],
        [12, `Grid: 1' squares, a stronger line every 10'`],
        [24, `Grid: 2' squares, a stronger line every 20'`],
        [60, `Grid: 5' squares, a stronger line every 50'`],
        [120, `Grid: 10' squares, a stronger line every 100'`],
    ])('says what a %i" square is, and where the stronger lines are', (spacing, key) => {
        expect(gridKey(spacing)).toBe(key);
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

describe('wrapWords', () => {
    it('breaks after a space or a hyphen, as many words to a line as fit', () => {
        expect(wrapWords('Tomatoes along the south-fence', 12)).toEqual(['Tomatoes', 'along the', 'south-fence']);
        expect(wrapWords('ui-tomatoes-along-the-south', 12)).toEqual(['ui-tomatoes-', 'along-the-', 'south']);
    });

    it('keeps text that fits on one line', () => {
        expect(wrapWords('North bed', 9)).toEqual(['North bed']);
    });

    it('breaks a word longer than a line inside it, or, told not to, gives none', () => {
        expect(wrapWords('Fig 1a2b3c4d', 4)).toEqual(['Fig', '1a2b', '3c4d']);
        expect(wrapWords('Fig 1a2b3c4d', 4, { breakWords: false })).toBeNull();
    });
});

// A character is taken as 0.6 of the text size, a line as 1.15, and the name
// may fill 0.85 of the plot each way
describe('labelOf', () => {
    const named = (friendlyName, lengthOnMap, widthOnMap) => aPlacedPlot({ friendlyName, lengthOnMap, widthOnMap });

    it("is the drawing's text size, on one line, for a plot that holds it", () => {
        expect(labelOf(named('North bed', 96, 48), 10)).toEqual({ size: 10, lines: ['North bed'], lineHeight: 11.5 });
    });

    // 96 * 0.85 / 6 = 13 characters a line at the full size
    it('wraps a name too long for a line, at the full size when the lines fit', () => {
        expect(labelOf(named('Tomatoes along the south fence', 96, 48), 10).lines)
            .toEqual(['Tomatoes', 'along the', 'south fence']);
    });

    it('fits a turned plot as it lies: narrow and deep', () => {
        const label = labelOf(named('Herbs by the back door', 24, 96), 10);

        expect(label.lines).toEqual(['Herbs', 'by', 'the', 'back', 'door']);
        expect(label.lines.every(line => line.length * label.size * 0.6 <= 24 * 0.85)).toBe(true);
        expect(label.lines.length * label.lineHeight).toBeLessThanOrEqual(96 * 0.85);
    });

    it('shrinks to fit a shallow plot', () => {
        const label = labelOf(named('North bed', 96, 10), 10);

        expect(label.size).toBeLessThan(10);
        expect(label.lineHeight).toBeLessThanOrEqual(10 * 0.85);
    });

    it('shrinks before it breaks a word, and breaks one only when nothing else fits', () => {
        expect(labelOf(named('Fig 1a2b3c4d', 48, 96), 10).lines).toEqual(['Fig', '1a2b3c4d']);
        expect(labelOf(named('Supercalifragilistic', 12, 96), 10).lines.length).toBeGreaterThan(1);
    });

    it('is none when it would be too small to read', () => {
        expect(labelOf(named('North bed', 96, 3), 10)).toBeNull();
        expect(labelOf(named('North bed', 96, 0), 10)).toBeNull();
        expect(labelOf(named('North bed', 0, 48), 10)).toBeNull();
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


describe('contrastRatio, which the colour checks below use', () => {
    it('is 21 for black on white, either way round, and 1 for a colour on itself', () => {
        expect(contrastRatio('#000000', '#ffffff')).toBe(21);
        expect(contrastRatio('#ffffff', '#000000')).toBe(21);
        expect(contrastRatio('#b00020', '#b00020')).toBe(1);
    });

    it('agrees with a published ratio', () => {
        // WebAIM's contrast checker gives #767676 on white 4.54:1
        expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
    });
});

// The drawing's colours are fixed, and the same in both themes, so they can
// be checked here rather than in a browser. A name is text, so it needs WCAG's
// 4.5:1. An outline or an edge is a shape, so it needs 3:1
describe("the drawing's colours", () => {
    const plotFills = [...Object.values(plotTypeColours), otherPlotTypeColour];

    it.each(plotFills)("write a plot's name readably on a fill of %s", fill => {
        expect(contrastRatio(mapColours.plotName, fill)).toBeGreaterThanOrEqual(4.5);
    });

    it.each([...plotFills, mapColours.ground])('outline a plot the service would refuse visibly on %s', colour => {
        expect(contrastRatio(mapColours.problemOutline, colour)).toBeGreaterThanOrEqual(3);
    });

    it.each([['a plot', 'plotBorder'], ['the map', 'edge']])("draw %s's edge visibly on the ground", (_, line) => {
        expect(contrastRatio(mapColours[line], mapColours.ground)).toBeGreaterThanOrEqual(3);
    });
});

import { formatInches, formatSize } from './display';

// A map is measured in whole inches from its top-left (northwest) corner: x
// runs east, y runs south. Its length is its x extent, its width its y
// extent. A placed plot's x and y are its top-left corner, and the service
// sends its extents on the map, after any turn, as lengthOnMap and widthOnMap

// The grid's spacings to choose from, in inches: 6", 1', 2', 5' and 10'
export const gridSpacings = [6, 12, 24, 60, 120];
// The most squares along a map's longer side that the default grid gives
const MOST_SQUARES = 60;
// Every tenth line of the grid is drawn stronger
const MAJOR_EVERY = 10;

/**
 * A plot's extents on a map: its length runs west to east and its width north
 * to south, swapped when it's turned. The service sends these for a saved
 * layout; the editor's preview works them out for one not yet saved.
 */
export function footprintOf({ lengthInInches, widthInInches }, rotated) {
    return rotated
        ? { lengthOnMap: widthInInches, widthOnMap: lengthInInches }
        : { lengthOnMap: lengthInInches, widthOnMap: widthInInches };
}

/**
 * A plot's corner moved, as little as it can be, to keep the plot inside the
 * map. A plot longer or wider than the map stays at that edge's 0: it can't
 * fit, and the service refuses it on Save.
 */
export function keepInside({ x, y, lengthOnMap, widthOnMap }, { lengthInInches, widthInInches }) {
    const within = (at, extent, mapExtent) => Math.max(0, Math.min(at, mapExtent - extent));
    return { x: within(x, lengthOnMap, lengthInInches), y: within(y, widthOnMap, widthInInches) };
}

/**
 * Where a dragged plot goes: its corner where the drag started, moved by the
 * pointer's travel in inches, to the nearest whole inch, then kept inside the
 * map.
 */
export function dragTo(plot, start, travel, map) {
    return keepInside({
        ...plot,
        x: Math.round(start.x + travel.x),
        y: Math.round(start.y + travel.y),
    }, map);
}

/**
 * A plot, turned (or turned back), with its corner kept inside the map. It
 * keeps its corner when it can. Null when the turned plot is longer or wider
 * than the map, so can't be turned.
 */
export function turnInside(plot, map) {
    const turned = { ...plot, lengthOnMap: plot.widthOnMap, widthOnMap: plot.lengthOnMap };
    if (turned.lengthOnMap > map.lengthInInches || turned.widthOnMap > map.widthInInches) {
        return null;
    }
    return { ...turned, rotated: !plot.rotated, ...keepInside(turned, map) };
}

// The service's layout rule, restated so the editor can show a problem
// before Save. These follow vigilant-harvest-service's map-geometry.ts, by
// name and by case: change one, and change the other

/**
 * True when two placed plots share an area larger than zero. A shared edge
 * or corner is not an overlap. As in the service, a plot 0 inches on a side
 * overlaps a plot it lies inside.
 */
export function overlaps(a, b) {
    return a.x < b.x + b.lengthOnMap
        && b.x < a.x + a.lengthOnMap
        && a.y < b.y + b.widthOnMap
        && b.y < a.y + a.widthOnMap;
}

/** True when a placed plot lies fully inside the map. A plot on the map's edge is inside. */
export function fitsWithin({ x, y, lengthOnMap, widthOnMap }, { lengthInInches, widthInInches }) {
    return x >= 0 && y >= 0 && x + lengthOnMap <= lengthInInches && y + widthOnMap <= widthInInches;
}

/**
 * Every plot that goes past the map's edge, by id, and every pair of plots
 * that overlap, each pair once, all in the order given. Inactive plots
 * count: an inactive bed is still on the ground.
 */
export function findLayoutProblems(map, plots) {
    const outOfBounds = plots.filter(plot => !fitsWithin(plot, map)).map(plot => plot.plotId);
    const overlapping = [];
    plots.forEach((first, i) => plots.slice(i + 1).forEach(second => {
        if (overlaps(first, second)) {
            overlapping.push([first.plotId, second.plotId]);
        }
    }));
    return { outOfBounds, overlapping };
}

/** The ids of every plot in a problem: past the edge, or in an overlapping pair. */
export function plotsWithProblems({ outOfBounds, overlapping }) {
    return [...new Set([...outOfBounds, ...overlapping.flat()])];
}

/**
 * The problems in words, as the service gives them when it refuses a save:
 * each plot past the edge, then each overlapping pair, by friendly name.
 * Empty when there are none.
 */
export function describeLayoutProblems({ outOfBounds, overlapping }, nameOf) {
    return [
        ...outOfBounds.map(plotId => `Plot "${nameOf(plotId)}" does not fit on the map`),
        ...overlapping.map(([a, b]) => `Plots "${nameOf(a)}" and "${nameOf(b)}" overlap`),
    ].join('. ');
}

/**
 * The grid's default spacing for a map: the smallest of `gridSpacings` that
 * gives at most 60 squares along the map's longer side, or the largest. So
 * a map up to 30' long gets 6" squares, and one up to 60' long 1' squares.
 */
export function autoGridSpacing(lengthInInches, widthInInches) {
    const longer = Math.max(lengthInInches, widthInInches);
    return gridSpacings.find(spacing => longer / spacing <= MOST_SQUARES) ?? gridSpacings.at(-1);
}

/**
 * The grid's lines inside a map: one every `spacing` inches (a foot unless
 * given), each across the whole map. `major` marks every tenth line, drawn
 * stronger, so a large map still reads. The map's own edges are not grid
 * lines.
 */
export function gridLines(lengthInInches, widthInInches, spacing = 12) {
    const across = (extent) => {
        const at = [];
        for (let inches = spacing; inches < extent; inches += spacing) {
            at.push({ at: inches, major: inches % (spacing * MAJOR_EVERY) === 0 });
        }
        return at;
    };
    return {
        vertical: across(lengthInInches),
        horizontal: across(widthInInches),
    };
}

/** What the grid's squares are, in words, for the key under the drawing. */
export function gridKey(spacing) {
    return `Grid: ${formatInches(spacing)} squares, a stronger line every ${formatInches(spacing * MAJOR_EVERY)}`;
}

/**
 * How the drawing is laid out, in the map's inches: a margin around the map
 * for the edge labels and the N mark, and a text size that reads at any map
 * size, both in proportion to the map's larger side.
 */
export function drawingScale(lengthInInches, widthInInches) {
    const larger = Math.max(lengthInInches, widthInInches);
    const margin = larger * 0.08;
    return {
        margin,
        fontSize: larger * 0.035,
        viewBox: [-margin, -margin, lengthInInches + 2 * margin, widthInInches + 2 * margin].join(' '),
    };
}

// A plot's name is fitted to the plot by estimate: jsdom measures no text,
// and the drawing is laid out before the browser could. A character is taken
// as this much of the text size, wider than most, so the estimate errs small
const CHARACTER_WIDTH = 0.6;
// Each line's height, as a share of the text size
const LINE_HEIGHT = 1.15;
// The share of the plot's length and width the name may fill
const FILL = 0.85;
// The smallest size tried, as a share of the drawing's text size: any smaller
// is too small to read
const SMALLEST = 0.4;
// Each size tried is this much of the one before
const STEP = 0.95;

/**
 * Words broken into lines of at most `most` characters, after a space or a
 * hyphen. A word longer than a line is broken inside it, or, without
 * `breakWords`, the text doesn't wrap and this is null.
 */
export function wrapWords(text, most, { breakWords = true } = {}) {
    const pieces = text.trim().match(/[^\s-]+-?|-/g) ?? [];
    const lines = [];
    let line = '';
    const joined = (before, piece) => (before === '' || before.endsWith('-') ? before + piece : `${before} ${piece}`);
    for (let piece of pieces) {
        if (piece.length > most && !breakWords) {
            return null;
        }
        while (piece.length > most) {
            if (line !== '') {
                lines.push(line);
                line = '';
            }
            lines.push(piece.slice(0, most));
            piece = piece.slice(most);
        }
        if (joined(line, piece).length <= most) {
            line = joined(line, piece);
        } else {
            lines.push(line);
            line = piece;
        }
    }
    if (line !== '') {
        lines.push(line);
    }
    return lines;
}

/**
 * A plot's name inside its rectangle, as it lies on the map, turned or not:
 * the largest size up to the drawing's text size at which the name, wrapped,
 * fits, and its lines. Its words are kept whole at any size that allows it,
 * and broken only when none does. Null when it fits at no size large enough
 * to read: the card on hover names the plot.
 */
export function labelOf(plot, fontSize) {
    const room = { across: plot.lengthOnMap * FILL, down: plot.widthOnMap * FILL };
    for (const breakWords of [false, true]) {
        for (let size = fontSize; size >= fontSize * SMALLEST; size *= STEP) {
            const most = Math.floor(room.across / (size * CHARACTER_WIDTH));
            const lines = most > 0 ? wrapWords(plot.friendlyName, most, { breakWords }) : null;
            if (lines?.length > 0 && lines.length * size * LINE_HEIGHT <= room.down) {
                return { size, lines, lineHeight: size * LINE_HEIGHT };
            }
        }
    }
    return null;
}

// The drawing's own colours, the same in both themes: its ground, grid and
// edge, each plot's border and name, and the red outline of a plot the
// service would refuse. The grid's lines are this colour, faded by the styles
export const mapColours = {
    ground: '#f1f8e9',
    gridLine: '#000000',
    edge: '#33691e',
    plotBorder: '#5d4037',
    plotName: '#212121',
    problemOutline: '#b00020',
};

// Each plot type's fill, and the fill of a type the app doesn't know
export const plotTypeColours = {
    'Bed': '#d7ccc8',
    'Raised Bed': '#bcaaa4',
    'Planter': '#ffe0b2',
    'Tree': '#c8e6c9',
};
export const otherPlotTypeColour = '#eceff1';

export const colourOf = plotType => plotTypeColours[plotType] ?? otherPlotTypeColour;

/** The legend: the plot types on the map, each once, in the order the app lists them, then any other. */
export function legendOf(plots) {
    const types = new Set(plots.map(plot => plot.plotType));
    const known = Object.keys(plotTypeColours).filter(type => types.has(type));
    const others = [...types].filter(type => !(type in plotTypeColours)).sort();
    return [...known, ...others].map(type => ({ type, colour: colourOf(type) }));
}

/** What the card says about a placed plot, a line each. */
export function describePlot(plot) {
    return [
        plot.plotType,
        `${formatSize(plot.lengthOnMap, plot.widthOnMap)} on the map`,
        `${formatInches(plot.x)} from the west edge, ${formatInches(plot.y)} from the north edge`,
        ...(plot.rotated ? ['Rotated'] : []),
        ...(plot.isActive ? [] : ['Inactive']),
    ];
}

// A map as GET /maps sends it, with any fields overridden: its own fields
// only, sizes in inches, length the x extent and width the y extent
export function aMap(overrides = {}) {
    return {
        mapId: 'map-1',
        plantingYear: 2026,
        name: 'Back garden',
        description: 'Behind the house',
        lengthInInches: 480,
        widthInInches: 360,
        ...overrides,
    };
}

// A plot as GET /maps/:mapId places it, with any fields overridden: its
// top-left corner at x, y, and its extents on the map after any turn
export function aPlacedPlot(overrides = {}) {
    return {
        plotId: 'plot-1',
        friendlyName: 'North bed',
        plotType: 'Raised Bed',
        isActive: true,
        x: 24,
        y: 36,
        rotated: false,
        lengthOnMap: 96,
        widthOnMap: 48,
        ...overrides,
    };
}

// A map as GET /maps/:mapId sends it: its own fields, and its plots
export function aMapWithPlots(overrides = {}, plots = [aPlacedPlot()]) {
    return { ...aMap(), plots, ...overrides };
}

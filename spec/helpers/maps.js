// A map as GET /maps sends it, with any fields overridden: its own fields
// only, sizes in inches, length the x extent and width the y extent
export function aMap(overrides = {}) {
    return {
        mapId: 'map-1',
        name: 'Back garden',
        description: 'Behind the house',
        lengthInInches: 480,
        widthInInches: 360,
        ...overrides,
    };
}

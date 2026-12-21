import mapsApi from '@/api/maps-api';
import { describeServiceCalls, serviceUrl, withToken } from '../../helpers/service-calls';

vi.mock('axios', async importOriginal =>
    (await import('../../helpers/axios-mock')).axiosWithMockedRequests(importOriginal));

describe('mapsApi', () => {
    afterEach(() => {
        vi.resetAllMocks();
    });

    describeServiceCalls([
        {
            name: 'createMap',
            // Only the fields the service takes for a new map: its year, but
            // never an id, nor plots
            call: () => mapsApi.createMap('a-token', {
                mapId: 'ignored', plantingYear: 2026, name: 'Back garden', description: null,
                lengthInInches: 480, widthInInches: 360, plots: [],
            }),
            verb: 'post',
            url: `${serviceUrl}/maps`,
            body: { plantingYear: 2026, name: 'Back garden', description: null, lengthInInches: 480, widthInInches: 360 },
        },
        {
            name: 'updateMap',
            // The map's own fields and its layout, each plot's place alone: not
            // the plot's details, nor its extents on the map
            // never the year either, which the service won't change
            call: () => mapsApi.updateMap('a-token', 'map-1', {
                mapId: 'ignored', plantingYear: 2026, name: 'Back garden', description: null, lengthInInches: 480, widthInInches: 360,
                plots: [{ plotId: 'plot-1', x: 24, y: 36, rotated: true, friendlyName: 'North bed', lengthOnMap: 48 }],
            }),
            verb: 'patch',
            url: `${serviceUrl}/maps/map-1`,
            body: {
                name: 'Back garden', description: null, lengthInInches: 480, widthInInches: 360,
                plots: [{ plotId: 'plot-1', x: 24, y: 36, rotated: true }],
            },
        },
        {
            name: 'deleteMap',
            call: () => mapsApi.deleteMap('a-token', 'map-1'),
            verb: 'delete',
            url: `${serviceUrl}/maps/map-1`,
        },
        {
            name: 'listMaps',
            call: () => mapsApi.listMaps('a-token', 2026),
            verb: 'get',
            url: `${serviceUrl}/maps`,
            config: withToken({ params: { plantingYear: 2026 } }),
        },
        {
            name: 'getMap',
            call: () => mapsApi.getMap('a-token', 'map-1'),
            verb: 'get',
            url: `${serviceUrl}/maps/map-1`,
        },
        {
            name: 'listPlacements',
            call: () => mapsApi.listPlacements('a-token', 2026),
            verb: 'get',
            url: `${serviceUrl}/maps/placements`,
            config: withToken({ params: { plantingYear: 2026 } }),
        },
    ]);
});

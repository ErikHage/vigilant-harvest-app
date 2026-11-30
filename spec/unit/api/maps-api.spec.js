import mapsApi from '@/api/maps-api';
import { describeServiceCalls, serviceUrl } from '../../helpers/service-calls';

vi.mock('axios', async importOriginal =>
    (await import('../../helpers/axios-mock')).axiosWithMockedRequests(importOriginal));

describe('mapsApi', () => {
    afterEach(() => {
        vi.resetAllMocks();
    });

    describeServiceCalls([
        {
            name: 'createMap',
            // Only the fields the service takes for a new map: never an id, nor plots
            call: () => mapsApi.createMap('a-token', {
                mapId: 'ignored', name: 'Back garden', description: null, lengthInInches: 480, widthInInches: 360, plots: [],
            }),
            verb: 'post',
            url: `${serviceUrl}/maps`,
            body: { name: 'Back garden', description: null, lengthInInches: 480, widthInInches: 360 },
        },
        {
            name: 'listMaps',
            call: () => mapsApi.listMaps('a-token'),
            verb: 'get',
            url: `${serviceUrl}/maps`,
        },
        {
            name: 'getMap',
            call: () => mapsApi.getMap('a-token', 'map-1'),
            verb: 'get',
            url: `${serviceUrl}/maps/map-1`,
        },
    ]);
});

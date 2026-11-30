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

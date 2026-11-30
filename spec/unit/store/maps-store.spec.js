import { createPinia, setActivePinia } from 'pinia';
import { useMapsStore } from '@/store';
import mapsApi from '@/api/maps-api';
import { httpError } from '../../helpers/http-errors';
import { aMap } from '../../helpers/maps';

vi.mock('@/api/maps-api');

const back = aMap();
const front = aMap({ mapId: 'map-2', name: 'Front garden' });

describe('useMapsStore', () => {
    let store;
    let consoleError;

    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem('vigilant-token', 'a-token');
        setActivePinia(createPinia());
        store = useMapsStore();
        vi.useFakeTimers();
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.resetAllMocks();
        vi.restoreAllMocks();
    });

    it('starts with no maps', () => {
        expect(store.maps).toEqual([]);
    });

    describe('fetchMaps', () => {
        it('loads the maps, with no alert', async () => {
            mapsApi.listMaps.mockResolvedValue([back, front]);

            await store.fetchMaps();

            expect(mapsApi.listMaps).toHaveBeenCalledWith('a-token');
            expect(store.maps).toEqual([back, front]);
            expect(store.alertVisible).toBe(false);
        });

        it('shows an alert and logs, keeping what it had, when the fetch fails', async () => {
            mapsApi.listMaps.mockResolvedValueOnce([back]);
            await store.fetchMaps();
            const err = httpError(500);
            mapsApi.listMaps.mockRejectedValueOnce(err);

            await store.fetchMaps();

            expect(store.alertMessage).toBe('error fetching maps');
            expect(store.alertType).toBe('error');
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store.maps).toEqual([back]);
        });
    });
});

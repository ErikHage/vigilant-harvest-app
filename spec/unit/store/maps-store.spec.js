import { createPinia, setActivePinia } from 'pinia';
import { useMapsStore } from '@/store';
import mapsApi from '@/api/maps-api';
import { apiError, httpError, serviceErrorBody } from '../../helpers/http-errors';
import { aMap, aMapWithPlots } from '../../helpers/maps';
import { lastMessage, messages } from '../../helpers/notifications';
import { signedOnWith } from '../../helpers/sign-in';
import { describeYearLoad } from '../../helpers/year-loads';

vi.mock('@/api/maps-api');

const back = aMap();
const front = aMap({ mapId: 'map-2', name: 'Front garden' });

describe('useMapsStore', () => {
    let store;
    let consoleError;

    beforeEach(() => {
        localStorage.clear();
        signedOnWith('a-token');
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

    it('starts with no maps, and no map fetched', () => {
        expect(store.maps).toEqual([]);
        expect(store.map).toBeNull();
        expect(store.loading).toBe(false);
    });

    describe('fetchMaps', () => {
        it("loads the year's maps", async () => {
            mapsApi.listMaps.mockResolvedValue([back, front]);

            await store.fetchMaps(2026);

            expect(mapsApi.listMaps).toHaveBeenCalledWith('a-token', 2026);
            expect(store.maps).toEqual([back, front]);
            expect(store.mapsLoadError).toBeNull();
        });

        it('sets the load error and logs, keeping what it had, when the fetch fails', async () => {
            mapsApi.listMaps.mockResolvedValueOnce([back]);
            await store.fetchMaps(2026);
            const err = httpError(500);
            mapsApi.listMaps.mockRejectedValueOnce(err);

            await store.fetchMaps(2026);

            expect(store.mapsLoadError).toBe('error fetching maps');
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store.maps).toEqual([back]);
        });

        describeYearLoad({
            useStore: useMapsStore,
            load: (store, year) => store.fetchMaps(year),
            fetch: mapsApi.listMaps,
            shown: store => store.maps,
            none: [],
            years: [{ answer: [back], shows: [back] }, { answer: [front], shows: [front] }],
            loadError: 'mapsLoadError',
            message: 'error fetching maps',
        });
    });

    describe('mapsOfYear', () => {
        it("resolves to the year's maps, and leaves the chosen year's alone", async () => {
            mapsApi.listMaps.mockResolvedValueOnce([back]);
            await store.fetchMaps(2026);
            mapsApi.listMaps.mockResolvedValueOnce([front]);

            await expect(store.mapsOfYear(2025)).resolves.toEqual([front]);

            expect(mapsApi.listMaps).toHaveBeenLastCalledWith('a-token', 2025);
            expect(store.maps).toEqual([back]);
            expect(store.yearMapsLoadError).toBeNull();
        });

        it('sets its own load error, and resolves to none, when the maps cannot be read', async () => {
            const err = httpError(500);
            mapsApi.listMaps.mockRejectedValue(err);

            await expect(store.mapsOfYear(2025)).resolves.toEqual([]);

            expect(store.yearMapsLoadError).toBe('error fetching maps');
            expect(store.mapsLoadError).toBeNull();
            expect(consoleError).toHaveBeenCalledWith(err);
        });
    });

    describe('fetchMap', () => {
        it('loads the map, with its plots, loading while it does', async () => {
            const map = aMapWithPlots();
            let loadingDuring;
            mapsApi.getMap.mockImplementation(async () => {
                loadingDuring = store.loading;
                return map;
            });

            await store.fetchMap('map-1');

            expect(mapsApi.getMap).toHaveBeenCalledWith('a-token', 'map-1');
            expect(store.map).toEqual(map);
            expect(loadingDuring).toBe(true);
            expect(store.loading).toBe(false);
            expect(store.mapLoadError).toBeNull();
        });

        it('says the map was not found, keeping the map it had, for an unknown id', async () => {
            mapsApi.getMap.mockResolvedValueOnce(aMapWithPlots());
            await store.fetchMap('map-1');
            const err = httpError(404);
            mapsApi.getMap.mockRejectedValueOnce(err);

            await store.fetchMap('no-such-map');

            expect(store.mapLoadError).toBe('Map not found');
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store.map.mapId).toBe('map-1');
            expect(store.loading).toBe(false);
        });

        it('sets the load error when the fetch fails otherwise', async () => {
            mapsApi.getMap.mockRejectedValue(httpError(500));

            await store.fetchMap('map-1');

            expect(store.mapLoadError).toBe('error fetching map');
            expect(store.loading).toBe(false);
        });
    });

    describe('createMap', () => {
        const newMap = { name: 'Side yard', description: null, lengthInInches: 150, widthInInches: 36 };

        it('saves the map, and resolves to it, with its id, with no message and no reload', async () => {
            const created = aMapWithPlots({ mapId: 'map-9', ...newMap }, []);
            mapsApi.createMap.mockResolvedValue(created);

            await expect(store.createMap(newMap)).resolves.toEqual(created);

            expect(mapsApi.createMap).toHaveBeenCalledWith('a-token', newMap);
            expect(mapsApi.listMaps).not.toHaveBeenCalled();
            expect(messages()).toEqual([]);
        });

        it("shows the service's reason for a refused map, and rejects", async () => {
            const err = apiError(400, serviceErrorBody(400, 'A map called "Side yard" already exists'));
            mapsApi.createMap.mockRejectedValue(err);

            await expect(store.createMap(newMap)).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'A map called "Side yard" already exists' });
        });

        it('says so in a toast, logs, and rejects, when it fails otherwise', async () => {
            const err = httpError(500);
            mapsApi.createMap.mockRejectedValue(err);

            await expect(store.createMap(newMap)).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'error creating map' });
            expect(consoleError).toHaveBeenCalledWith(err);
        });
    });

    describe('updateMap', () => {
        const changes = {
            name: 'Back garden', description: null, lengthInInches: 480, widthInInches: 360,
            plots: [{ plotId: 'plot-1', x: 0, y: 0, rotated: false }],
        };

        it('saves the map, and keeps and resolves to the saved one', async () => {
            const saved = aMapWithPlots();
            mapsApi.updateMap.mockResolvedValue(saved);

            await expect(store.updateMap('map-1', changes)).resolves.toEqual(saved);

            expect(mapsApi.updateMap).toHaveBeenCalledWith('a-token', 'map-1', changes);
            expect(store.map).toEqual(saved);
            expect(messages()).toEqual([]);
        });

        it("shows the service's reason for a refused layout, keeps the map it had, and rejects", async () => {
            mapsApi.getMap.mockResolvedValue(aMapWithPlots());
            await store.fetchMap('map-1');
            const err = apiError(409, serviceErrorBody(409, 'Plot "North bed" is on another map'));
            mapsApi.updateMap.mockRejectedValue(err);

            await expect(store.updateMap('map-1', changes)).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'Plot "North bed" is on another map' });
            expect(store.map).toEqual(aMapWithPlots());
        });

        it('says so in a toast, and rejects, when it fails otherwise', async () => {
            mapsApi.updateMap.mockRejectedValue(httpError(500));

            await expect(store.updateMap('map-1', changes)).rejects.toBeDefined();

            expect(lastMessage()).toEqual({ color: 'error', text: 'error saving map' });
        });
    });

    describe('fetchPlacements', () => {
        const placements = [
            { plotId: 'plot-7', mapId: 'map-2', mapName: 'Front garden' },
            { plotId: 'plot-1', mapId: 'map-1', mapName: 'Back garden' },
        ];

        it("resolves to every placement in the year, in one read, and keeps none", async () => {
            mapsApi.listPlacements.mockResolvedValue(placements);

            await expect(store.fetchPlacements(2026)).resolves.toEqual(placements);

            expect(mapsApi.listPlacements).toHaveBeenCalledWith('a-token', 2026);
            expect(mapsApi.listMaps).not.toHaveBeenCalled();
            expect(mapsApi.getMap).not.toHaveBeenCalled();
            expect(store.placementsLoadError).toBeNull();
        });

        it('sets the load error, and resolves to none, when the placements cannot be read', async () => {
            mapsApi.listPlacements.mockRejectedValue(httpError(500));

            await expect(store.fetchPlacements(2026)).resolves.toEqual([]);

            expect(store.placementsLoadError).toBe('error fetching placements');
        });
    });

    describe('deleteMap', () => {
        it('deletes the map, and forgets it as the one last fetched', async () => {
            mapsApi.getMap.mockResolvedValue(aMapWithPlots());
            await store.fetchMap('map-1');
            mapsApi.deleteMap.mockResolvedValue(undefined);

            await store.deleteMap('map-1');

            expect(mapsApi.deleteMap).toHaveBeenCalledWith('a-token', 'map-1');
            expect(store.map).toBeNull();
            expect(messages()).toEqual([]);
        });

        it('keeps another map it last fetched', async () => {
            mapsApi.getMap.mockResolvedValue(aMapWithPlots());
            await store.fetchMap('map-1');
            mapsApi.deleteMap.mockResolvedValue(undefined);

            await store.deleteMap('map-2');

            expect(store.map.mapId).toBe('map-1');
        });

        it('says so in a toast, logs, and rejects, when it fails', async () => {
            const err = httpError(500);
            mapsApi.deleteMap.mockRejectedValue(err);

            await expect(store.deleteMap('map-1')).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'error deleting map' });
            expect(consoleError).toHaveBeenCalledWith(err);
        });
    });
});

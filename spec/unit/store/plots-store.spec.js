import { createPinia, setActivePinia } from 'pinia';
import { usePlotsStore } from '@/store';
import plotsApi from '@/api/plots-api';
import { apiError, httpError, serviceErrorBody } from '../../helpers/http-errors';
import { lastMessage, messages } from '../../helpers/notifications';
import { signedOnWith } from '../../helpers/sign-in';

vi.mock('@/api/plots-api');

const north = { plotId: 'plot-1', friendlyName: 'North bed' };
const south = { plotId: 'plot-2', friendlyName: 'South bed' };

describe('usePlotsStore', () => {
    let store;
    let consoleError;

    beforeEach(() => {
        localStorage.clear();
        signedOnWith('a-token');
        setActivePinia(createPinia());
        store = usePlotsStore();
        vi.useFakeTimers();
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.resetAllMocks();
        vi.restoreAllMocks();
    });

    it('starts with no plots', () => {
        expect(store.plots).toEqual([]);
        expect(store.plotsById).toEqual({});
    });

    describe('fetchPlots', () => {
        it('loads the plots, and indexes them by id', async () => {
            plotsApi.fetchPlots.mockResolvedValue([north, south]);

            await store.fetchPlots();

            expect(plotsApi.fetchPlots).toHaveBeenCalledWith('a-token');
            expect(store.plots).toEqual([north, south]);
            expect(store.plotsById).toEqual({ 'plot-1': north, 'plot-2': south });
        });

        it('sets the load error and logs, keeping what it had, when the fetch fails', async () => {
            plotsApi.fetchPlots.mockResolvedValueOnce([north]);
            await store.fetchPlots();
            const err = httpError(500);
            plotsApi.fetchPlots.mockRejectedValueOnce(err);

            await store.fetchPlots();

            expect(store.plotsLoadError).toBe('error fetching plots');
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store.plots).toEqual([north]);
        });

        // The page stops saying so once a load starts, and says so again if it fails
        it('clears the load error when it loads again', async () => {
            plotsApi.fetchPlots.mockRejectedValueOnce(httpError(500));
            await store.fetchPlots();
            let resolve;
            plotsApi.fetchPlots.mockReturnValueOnce(new Promise(r => { resolve = r; }));

            const loading = store.fetchPlots();
            expect(store.plotsLoadError).toBeNull();
            resolve([north]);
            await loading;

            expect(store.plotsLoadError).toBeNull();
            expect(store.plots).toEqual([north]);
        });
    });

    describe('upsertPlot', () => {
        it('saves the plot, with no message and no reload', async () => {
            plotsApi.upsertPlot.mockResolvedValue({});

            await store.upsertPlot(north);

            expect(plotsApi.upsertPlot).toHaveBeenCalledWith('a-token', north);
            expect(plotsApi.fetchPlots).not.toHaveBeenCalled();
            expect(messages()).toEqual([]);
        });

        // The dialog that called it stays open, and says why
        it('says so in a toast, logs, and rejects, when it fails', async () => {
            const err = httpError(500);
            plotsApi.upsertPlot.mockRejectedValue(err);

            await expect(store.upsertPlot(north)).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'error upserting plot' });
            expect(consoleError).toHaveBeenCalledWith(err);
        });

        it("shows the service's reason for a refused plot", async () => {
            plotsApi.upsertPlot.mockRejectedValue(apiError(400, serviceErrorBody(400, 'friendlyName is required')));

            await store.upsertPlot(north).catch(() => {});

            expect(lastMessage()).toEqual({ color: 'error', text: 'friendlyName is required' });
        });
    });
});

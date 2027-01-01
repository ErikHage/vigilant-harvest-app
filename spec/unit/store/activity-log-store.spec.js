import { createPinia, setActivePinia } from 'pinia';
import { useActivityLogStore } from '@/store';
import activityLogApi from '@/api/activity-log-api';
import activityTypesList from '@/api/static-data/activity-types';
import { httpError } from '../../helpers/http-errors';
import { lastMessage, messages } from '../../helpers/notifications';
import { signedOnWith } from '../../helpers/sign-in';
import { describeYearLoad } from '../../helpers/year-loads';

vi.mock('@/api/activity-log-api');

const entry = { activityType: 'Fertilize', subType: 'Bone Meal', plantingYear: 2026, notes: 'beans' };

describe('useActivityLogStore', () => {
    let store;
    let consoleError;

    beforeEach(() => {
        localStorage.clear();
        signedOnWith('a-token');
        setActivePinia(createPinia());
        store = useActivityLogStore();
        vi.useFakeTimers();
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.resetAllMocks();
        vi.restoreAllMocks();
    });

    it('starts with no entries', () => {
        expect(store.activityLogEntries).toEqual([]);
    });

    // One list, so a logged activity and a scheduled one have the same name
    it("offers the same activity types as the schedules", () => {
        expect(store.activityTypes).toEqual(activityTypesList.activityTypes);
    });

    describe('fetchActivityLogEntriesByYear', () => {
        it("loads the year's entries", async () => {
            activityLogApi.fetchActivityLogEntriesByYear.mockResolvedValue([entry]);

            await store.fetchActivityLogEntriesByYear(2026);

            expect(activityLogApi.fetchActivityLogEntriesByYear).toHaveBeenCalledWith('a-token', 2026);
            expect(store.activityLogEntries).toEqual([entry]);
        });

        it('sets the load error and logs, keeping what it had, when the fetch fails', async () => {
            activityLogApi.fetchActivityLogEntriesByYear.mockResolvedValueOnce([entry]);
            await store.fetchActivityLogEntriesByYear(2026);
            const err = httpError(500);
            activityLogApi.fetchActivityLogEntriesByYear.mockRejectedValueOnce(err);

            await store.fetchActivityLogEntriesByYear(2026);

            expect(store.activityLogEntriesLoadError).toBe('error fetching activity log entries by year');
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store.activityLogEntries).toEqual([entry]);
        });

        describeYearLoad({
            useStore: useActivityLogStore,
            load: (store, year) => store.fetchActivityLogEntriesByYear(year),
            fetch: activityLogApi.fetchActivityLogEntriesByYear,
            shown: store => store.activityLogEntries,
            none: [],
            years: [{ answer: [entry], shows: [entry] }, { answer: [{ ...entry, plantingYear: 2025 }], shows: [{ ...entry, plantingYear: 2025 }] }],
            loadError: 'activityLogEntriesLoadError',
            message: 'error fetching activity log entries by year',
        });
    });

    describe('upsertActivityLogEntry', () => {
        it('saves the entry, with no message and no reload', async () => {
            activityLogApi.upsertActivityLogEntry.mockResolvedValue({});

            await store.upsertActivityLogEntry(entry);

            expect(activityLogApi.upsertActivityLogEntry).toHaveBeenCalledWith('a-token', entry);
            expect(activityLogApi.fetchActivityLogEntriesByYear).not.toHaveBeenCalled();
            expect(messages()).toEqual([]);
        });

        // The dialog that called it stays open, and says why
        it('says so in a toast, logs, and rejects, when it fails', async () => {
            const err = httpError(400);
            activityLogApi.upsertActivityLogEntry.mockRejectedValue(err);

            await expect(store.upsertActivityLogEntry(entry)).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'error upserting activity log entry' });
            expect(consoleError).toHaveBeenCalledWith(err);
        });
    });
});

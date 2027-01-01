import { createPinia, setActivePinia } from 'pinia';
import { useJournalStore } from '@/store';
import journalApi from '@/api/journal-api';
import { httpError } from '../../helpers/http-errors';
import { lastMessage, messages } from '../../helpers/notifications';
import { signedOnWith } from '../../helpers/sign-in';
import { describeYearLoad } from '../../helpers/year-loads';

vi.mock('@/api/journal-api');

const entry = { plantingYear: 2026, title: 'First frost', body: 'Covered the peppers' };

describe('useJournalStore', () => {
    let store;
    let consoleError;

    beforeEach(() => {
        localStorage.clear();
        signedOnWith('a-token');
        setActivePinia(createPinia());
        store = useJournalStore();
        vi.useFakeTimers();
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.resetAllMocks();
        vi.restoreAllMocks();
    });

    it('starts with no entries', () => {
        expect(store.journalEntries).toEqual([]);
    });

    describe('fetchJournalEntriesByYear', () => {
        it("loads the year's entries", async () => {
            journalApi.fetchJournalEntriesByYear.mockResolvedValue([entry]);

            await store.fetchJournalEntriesByYear(2026);

            expect(journalApi.fetchJournalEntriesByYear).toHaveBeenCalledWith('a-token', 2026);
            expect(store.journalEntries).toEqual([entry]);
        });

        it('sets the load error and logs, keeping what it had, when the fetch fails', async () => {
            journalApi.fetchJournalEntriesByYear.mockResolvedValueOnce([entry]);
            await store.fetchJournalEntriesByYear(2026);
            const err = httpError(400);
            journalApi.fetchJournalEntriesByYear.mockRejectedValueOnce(err);

            await store.fetchJournalEntriesByYear(2026);

            expect(store.journalEntriesLoadError).toBe('error fetching journal entries by year');
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store.journalEntries).toEqual([entry]);
        });

        describeYearLoad({
            useStore: useJournalStore,
            load: (store, year) => store.fetchJournalEntriesByYear(year),
            fetch: journalApi.fetchJournalEntriesByYear,
            shown: store => store.journalEntries,
            none: [],
            years: [{ answer: [entry], shows: [entry] }, { answer: [{ ...entry, plantingYear: 2025 }], shows: [{ ...entry, plantingYear: 2025 }] }],
            loadError: 'journalEntriesLoadError',
            message: 'error fetching journal entries by year',
        });
    });

    describe('upsertJournalEntry', () => {
        it('saves the entry, with no message and no reload', async () => {
            journalApi.upsertJournalEntry.mockResolvedValue({});

            await store.upsertJournalEntry(entry);

            expect(journalApi.upsertJournalEntry).toHaveBeenCalledWith('a-token', entry);
            expect(journalApi.fetchJournalEntriesByYear).not.toHaveBeenCalled();
            expect(messages()).toEqual([]);
        });

        // The dialog that called it stays open, and says why
        it('says so in a toast, logs, and rejects, when it fails', async () => {
            const err = httpError(400);
            journalApi.upsertJournalEntry.mockRejectedValue(err);

            await expect(store.upsertJournalEntry(entry)).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: 'error upserting journal entry' });
            expect(consoleError).toHaveBeenCalledWith(err);
        });
    });
});

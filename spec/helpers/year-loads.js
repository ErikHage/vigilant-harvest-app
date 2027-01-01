import { httpError } from './http-errors';

// An answer the test gives when it likes, from the mocked `fetch`
export function heldAnswer(fetch) {
    let settle;
    const promise = new Promise((resolve, reject) => {
        settle = { resolve, reject };
    });
    fetch.mockReturnValueOnce(promise);
    return settle;
}

// A store's load of a year's data never leaves it, or its load error, under
// another year. One year's showed under another until its own came, and stayed
// if they never did (#26, #97). Call it inside the store's describe, whose
// beforeEach sets the pinia and mocks console.error. Given:
// - `useStore`, and `load(store, year)`, the action;
// - `fetch`: the API function it calls, mocked;
// - `shown(store)`: the state it fills, `none` before it has;
// - `years`: two years' data, each { answer, shows }: what `fetch` resolves
//   to, and what `shown` is then;
// - `loadError`: the state's field for it, and `message`, what it says.
export function describeYearLoad({ useStore, load, fetch, shown, none, years: [first, second], loadError, message }) {
    describe('for another year', () => {
        let store;

        beforeEach(() => {
            store = useStore();
        });

        async function loadFirst() {
            fetch.mockResolvedValueOnce(first.answer);
            await load(store, 2026);
            expect(shown(store)).toEqual(first.shows);
        }

        it("drops the last year's as the load starts", async () => {
            await loadFirst();
            const answer = heldAnswer(fetch);

            const loading = load(store, 2025);
            expect(shown(store)).toEqual(none);

            answer.resolve(second.answer);
            await loading;
            expect(shown(store)).toEqual(second.shows);
        });

        it('keeps what it has while the same year loads again', async () => {
            await loadFirst();
            const answer = heldAnswer(fetch);

            const loading = load(store, 2026);
            expect(shown(store)).toEqual(first.shows);

            answer.resolve(second.answer);
            await loading;
            expect(shown(store)).toEqual(second.shows);
        });

        it('has none, and the load error, when the load fails', async () => {
            await loadFirst();
            fetch.mockRejectedValueOnce(httpError(500));

            await load(store, 2025);

            expect(shown(store)).toEqual(none);
            expect(store[loadError]).toBe(message);
        });

        it("ignores the earlier year's when it comes late", async () => {
            const late = heldAnswer(fetch);
            const loadingLate = load(store, 2026);
            fetch.mockResolvedValueOnce(second.answer);
            await load(store, 2025);

            late.resolve(first.answer);
            await loadingLate;

            expect(shown(store)).toEqual(second.shows);
        });

        it("logs the earlier year's failure when it comes late, and shows no load error", async () => {
            const late = heldAnswer(fetch);
            const loadingLate = load(store, 2026);
            fetch.mockResolvedValueOnce(second.answer);
            await load(store, 2025);
            const err = httpError(500);

            late.reject(err);
            await loadingLate;

            expect(shown(store)).toEqual(second.shows);
            expect(store[loadError]).toBeNull();
            expect(console.error).toHaveBeenCalledWith(err);
        });
    });
}

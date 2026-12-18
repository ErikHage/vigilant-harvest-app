import storageUtils from '@/utils/storage-utils';

describe('storageUtils', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    describe('local storage entries', () => {
        it('stores, reads and clears an entry', () => {
            storageUtils.setLocalStorageEntry('planting-year', 2026);

            // localStorage keeps strings, so a number comes back as one
            expect(storageUtils.getLocalStorageEntry('planting-year')).toBe('2026');

            storageUtils.clearLocalStorageEntry('planting-year');

            expect(storageUtils.getLocalStorageEntry('planting-year')).toBeNull();
        });

        it('reads a missing entry as null', () => {
            expect(storageUtils.getLocalStorageEntry('missing')).toBeNull();
        });

        it('reads an empty entry as null', () => {
            localStorage.setItem('empty', '');

            expect(storageUtils.getLocalStorageEntry('empty')).toBeNull();
        });
    });
});

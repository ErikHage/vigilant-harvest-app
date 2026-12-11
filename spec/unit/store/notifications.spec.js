import { appToast, loadFailure, notify, notifyFailure } from '@/store/notifications';
import { lastMessage, messages } from '../../helpers/notifications';

describe('notifications', () => {
    let consoleError;

    beforeEach(() => {
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        consoleError.mockRestore();
    });

    it('gives a message as a toast of its type, for three seconds', () => {
        notify('success', 'planting updated successfully');

        expect(appToast.show).toHaveBeenCalledWith('planting updated successfully', { color: 'success', timeout: 3000 });
        expect(lastMessage()).toEqual({ color: 'success', text: 'planting updated successfully' });
    });

    it('logs a failed action, and says so as an error', () => {
        const err = new Error('refused');

        notifyFailure(err, 'error saving map');

        expect(consoleError).toHaveBeenCalledWith(err);
        expect(lastMessage()).toEqual({ color: 'error', text: 'error saving map' });
    });

    it("logs a failed load, and gives its message back for the page, not a toast", () => {
        const err = new Error('unreachable');

        expect(loadFailure(err, 'error fetching maps')).toBe('error fetching maps');

        expect(consoleError).toHaveBeenCalledWith(err);
        expect(messages()).toEqual([]);
    });
});

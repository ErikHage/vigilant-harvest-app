import { createPinia, setActivePinia } from 'pinia';
import router from '@/router';
import { useAuthenticationStore } from '@/store';
import { endSignIn } from '@/utils/sign-in-ended';
import { takeDestination } from '@/utils/sign-on-destination';
import { messages } from '../../helpers/notifications';

vi.mock('@/router', () => ({
    default: {
        currentRoute: { value: { fullPath: '/dashboard/plots' } },
        push: vi.fn(async () => {}),
    },
}));

describe('endSignIn', () => {
    let store;

    beforeEach(() => {
        setActivePinia(createPinia());
        store = useAuthenticationStore();
        store.isAuthenticated = true;
        // logout's own work is the store's spec's: here, what it is called
        // for. Like the real one, it asks feral first, and is signed out after
        vi.spyOn(store, 'logout').mockImplementation(async () => {
            await new Promise(resolve => setTimeout(resolve, 0));
            store.isAuthenticated = false;
            return null;
        });
    });

    afterEach(() => {
        sessionStorage.clear();
        vi.clearAllMocks();
        vi.restoreAllMocks();
    });

    it('logs out, goes to the login page, and says the sign-in ended', async () => {
        await endSignIn();

        expect(store.logout).toHaveBeenCalledTimes(1);
        // the login page
        expect(router.push).toHaveBeenCalledWith('/');
        expect(messages()).toEqual([{ color: 'warning', text: 'Your sign-in ended. Sign in again' }]);
    });

    it('comes back to the page after the next sign-on', async () => {
        await endSignIn();

        expect(takeDestination()).toBe('/dashboard/plots');
    });

    // A page's calls fail together: one sign-out, one message
    it('signs out once for calls refused at the same time', async () => {
        await Promise.all([endSignIn(), endSignIn(), endSignIn()]);

        expect(store.logout).toHaveBeenCalledTimes(1);
        expect(router.push).toHaveBeenCalledTimes(1);
        expect(messages()).toHaveLength(1);
    });

    // A call refused after the sign-out, from before it
    it('does nothing once signed out', async () => {
        await endSignIn();

        await endSignIn();

        expect(store.logout).toHaveBeenCalledTimes(1);
        expect(messages()).toHaveLength(1);
    });

    it('does nothing when not signed in', async () => {
        store.isAuthenticated = false;

        await endSignIn();

        expect(store.logout).not.toHaveBeenCalled();
        expect(router.push).not.toHaveBeenCalled();
    });
});

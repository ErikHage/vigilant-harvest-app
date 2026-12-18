import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import LandingPage from '@/components/views/LandingPage.vue';
import { useAuthenticationStore } from '@/store';
import { mountWithPlugins } from '../../../helpers/mount';

// The store's actions are stubs: `stored` says whether a sign-in is kept, and
// `accepted` whether the service accepts its token
async function landWith(search, { stored, accepted }) {
    window.history.replaceState({}, '', `/apps/vigilant-harvest/landing${search}`);
    const pinia = createTestingPinia();
    const store = useAuthenticationStore(pinia);
    store.tokenPresent.mockResolvedValue(stored);
    store.verifyToken.mockImplementation(async () => {
        store.isAuthenticated = accepted;
    });
    const $router = { push: vi.fn() };

    const wrapper = mountWithPlugins(LandingPage, { global: { plugins: [pinia], mocks: { $router } } });
    await flushPromises();
    return { wrapper, store, $router };
}

describe('LandingPage', () => {
    afterEach(() => {
        window.history.replaceState({}, '', '/');
        sessionStorage.clear();
        vi.restoreAllMocks();
    });

    it('shows nothing', async () => {
        const { wrapper } = await landWith('', { stored: true, accepted: true });

        expect(wrapper.text()).toBe('');
    });

    describe('signed on', () => {
        it('goes to the dashboard, without signing on again', async () => {
            const { store, $router } = await landWith('', { stored: true, accepted: true });

            expect(store.verifyToken).toHaveBeenCalledOnce();
            expect($router.push).toHaveBeenCalledWith('/dashboard');
            expect(store.startSignOn).not.toHaveBeenCalled();
        });

        // Where the guard found them going (backlog A9), once
        it('goes where they were going', async () => {
            sessionStorage.setItem('sign-on-destination', '/dashboard/plants/plant-1/details?tab=growing');

            const { $router } = await landWith('', { stored: true, accepted: true });

            expect($router.push).toHaveBeenCalledWith('/dashboard/plants/plant-1/details?tab=growing');
            expect(sessionStorage.getItem('sign-on-destination')).toBeNull();
        });

        // Only the dashboard's pages, so the stored value can't send them elsewhere
        it.each(['https://example.invalid/', '//example.invalid/', '/landing', '/dashboards'])(
            'goes to the dashboard in place of %s', async destination => {
                sessionStorage.setItem('sign-on-destination', destination);

                const { $router } = await landWith('', { stored: true, accepted: true });

                expect($router.push).toHaveBeenCalledWith('/dashboard');
            });
    });

    // From the portal's applications page: with feral's session open, the
    // sign-on comes straight back
    describe('not signed on', () => {
        // Anything in the query is ignored, an old single sign-on ticket with the rest
        it.each(['', '?sso=a-ticket', '?other=1'])(
            'signs on straight away, with no click and nothing to verify (%s)', async search => {
                const { store, $router } = await landWith(search, { stored: false, accepted: false });

                expect(store.startSignOn).toHaveBeenCalledOnce();
                expect(store.verifyToken).not.toHaveBeenCalled();
                expect($router.push).not.toHaveBeenCalled();
            });

        it('signs on straight away when the service rejects the stored token', async () => {
            const { store, $router } = await landWith('', { stored: true, accepted: false });

            expect(store.verifyToken).toHaveBeenCalledOnce();
            expect(store.startSignOn).toHaveBeenCalledOnce();
            expect($router.push).not.toHaveBeenCalled();
        });
    });
});

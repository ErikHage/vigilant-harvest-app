import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import LoginPage from '@/components/views/LoginPage.vue';
import { useAuthenticationStore } from '@/store';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled } from '../../../helpers/fields';

// Mounts the page, with `verified` as the service's answer about a stored
// token, if there is one
async function mountLoginPage({ tokenStored = false, verified = false, authentication = {} } = {}) {
    const pinia = createTestingPinia({ initialState: { authentication } });
    const store = useAuthenticationStore(pinia);
    store.tokenPresent.mockResolvedValue(tokenStored);
    store.verifyToken.mockImplementation(async () => {
        store.isAuthenticated = verified;
    });
    const $router = { push: vi.fn() };

    const wrapper = mountWithPlugins(LoginPage, {
        global: { plugins: [pinia], mocks: { $router } },
    });
    await flushPromises();
    return { wrapper, store, $router };
}

describe('LoginPage', () => {
    beforeEach(() => {
        vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('shows the title, the logo and the sign-on button', async () => {
        const { wrapper } = await mountLoginPage();

        expect(wrapper.find('h1').text()).toBe('Vigilant Harvest');
        expect(wrapper.find('h3').text()).toBe('An Online Garden Tracker');
        expect(wrapper.find('img[alt="Logo"]').attributes('src')).toBe('/assets-test/ai-owl.jpg');
        expect(wrapper.find('h2').text()).toBe('Authenticate with Identity Provider');
        expect(buttonLabelled(wrapper, 'SSO').exists()).toBe(true);
    });

    // on a phone, rather than end in an ellipsis
    it("wraps the sign-on card's title", async () => {
        const { wrapper } = await mountLoginPage();

        expect(wrapper.find('h2').element.closest('.fr-card').classList).toContain('fr-card--wrap-title');
    });

    it('sends the browser to sign on when SSO is pressed', async () => {
        const { wrapper, store } = await mountLoginPage();

        await buttonLabelled(wrapper, 'SSO').trigger('click');

        expect(store.startSignOn).toHaveBeenCalledTimes(1);
    });

    it('stays put, without asking the service, when no token is stored', async () => {
        const { store, $router } = await mountLoginPage();

        expect(store.verifyToken).not.toHaveBeenCalled();
        expect($router.push).not.toHaveBeenCalled();
    });

    it('goes to the dashboard when the stored token is accepted', async () => {
        const { store, $router } = await mountLoginPage({ tokenStored: true, verified: true });

        expect(store.verifyToken).toHaveBeenCalledTimes(1);
        expect($router.push).toHaveBeenCalledWith('/dashboard');
        expect(store.clearToken).not.toHaveBeenCalled();
    });

    // verifyToken forgets a rejected token itself
    it('stays put when the stored token is rejected', async () => {
        const { store, $router } = await mountLoginPage({ tokenStored: true, verified: false });

        expect(store.verifyToken).toHaveBeenCalledTimes(1);
        expect(store.clearToken).not.toHaveBeenCalled();
        expect($router.push).not.toHaveBeenCalled();
    });

    // The store's verifyToken never rejects (authenticationApi.verifyActorToken
    // turns every failure into false), so this branch can't run in the app
    it('clears the stored token if verifying it throws', async () => {
        const pinia = createTestingPinia();
        const store = useAuthenticationStore(pinia);
        store.tokenPresent.mockResolvedValue(true);
        store.verifyToken.mockRejectedValue(new Error('unexpected'));

        mountWithPlugins(LoginPage, { global: { plugins: [pinia], mocks: { $router: { push: vi.fn() } } } });
        await flushPromises();

        expect(store.clearToken).toHaveBeenCalledTimes(1);
    });
});

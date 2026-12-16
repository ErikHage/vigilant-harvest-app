import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import CallbackPage from '@/components/views/CallbackPage.vue';
import { useAuthenticationStore } from '@/store';
import { rememberDestination } from '@/utils/sign-on-destination';
import { rememberSignOnRequest } from '@/utils/pkce';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled } from '../../../helpers/fields';

// The page as feral-authentication sends the browser back to it, with
// `query`, after this tab started a sign-on with state "the-state".
// `redeems` is whether the service takes the code
async function arriveWith(query, { redeems = true, started = true } = {}) {
    if (started) {
        rememberSignOnRequest({ verifier: 'the-verifier', state: 'the-state' });
    }
    const pinia = createTestingPinia();
    const store = useAuthenticationStore(pinia);
    store.authenticateWithCode.mockResolvedValue(redeems);
    const $router = { replace: vi.fn() };

    const wrapper = mountWithPlugins(CallbackPage, {
        global: { plugins: [pinia], mocks: { $router, $route: { query } } },
    });
    await flushPromises();
    return { wrapper, store, $router };
}

const failureOf = wrapper => wrapper.findComponent({ name: 'FrAlert' });

describe('CallbackPage', () => {
    beforeEach(() => {
        vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        sessionStorage.clear();
        vi.restoreAllMocks();
    });

    describe('with a code for the sign-on this tab started', () => {
        it('redeems the code with the verifier, and goes to the dashboard', async () => {
            const { store, $router } = await arriveWith({ code: 'a-code', state: 'the-state' });

            expect(store.authenticateWithCode).toHaveBeenCalledWith('a-code', 'the-verifier');
            expect($router.replace).toHaveBeenCalledWith('/dashboard');
        });

        it('goes where the visit was going when the guard sent it to sign on', async () => {
            rememberDestination('/dashboard/plants');

            const { $router } = await arriveWith({ code: 'a-code', state: 'the-state' });

            expect($router.replace).toHaveBeenCalledWith('/dashboard/plants');
        });

        it('says so, and stays, when the code is refused', async () => {
            const { wrapper, $router } = await arriveWith({ code: 'a-code', state: 'the-state' }, { redeems: false });

            expect(failureOf(wrapper).text()).toContain('the code was refused');
            expect($router.replace).not.toHaveBeenCalled();
        });
    });

    describe('with no code to redeem', () => {
        it.each([
            ['another state', { code: 'a-code', state: 'another-state' }, {},
                'this answer is not for a sign-on this tab started'],
            ['no state', { code: 'a-code' }, {}, 'this answer is not for a sign-on this tab started'],
            ['no sign-on started in this tab', { code: 'a-code', state: 'the-state' }, { started: false },
                'this answer is not for a sign-on this tab started'],
            ['no code', { state: 'the-state' }, {}, 'feral-authentication sent no code'],
        ])('redeems nothing, and says why, for %s', async (_, query, options, reason) => {
            const { wrapper, store, $router } = await arriveWith(query, options);

            expect(store.authenticateWithCode).not.toHaveBeenCalled();
            expect(failureOf(wrapper).text()).toContain("Couldn't sign you on");
            expect(failureOf(wrapper).text()).toContain(reason);
            expect($router.replace).not.toHaveBeenCalled();
        });

        it.each([
            ['access_denied', "feral-authentication refused: you don't have access to Vigilant Harvest"],
            ['invalid_request', 'feral-authentication refused: invalid_request'],
        ])("shows feral-authentication's error %s", async (error, message) => {
            const { wrapper, store } = await arriveWith({ error, state: 'the-state' });

            expect(store.authenticateWithCode).not.toHaveBeenCalled();
            expect(failureOf(wrapper).text()).toContain(message);
        });

        // So a second visit to the same answer can't use it
        it('forgets the request all the same', async () => {
            await arriveWith({ error: 'access_denied', state: 'the-state' });

            expect(sessionStorage.getItem('sign-on-request')).toBeNull();
        });

        it('offers to sign on again', async () => {
            const { wrapper, store } = await arriveWith({ error: 'access_denied', state: 'the-state' });

            await buttonLabelled(wrapper, 'Sign on again').trigger('click');

            expect(store.startSignOn).toHaveBeenCalledTimes(1);
        });
    });

    it('says it is signing on while the code is redeemed', async () => {
        rememberSignOnRequest({ verifier: 'the-verifier', state: 'the-state' });
        const pinia = createTestingPinia();
        useAuthenticationStore(pinia).authenticateWithCode.mockReturnValue(new Promise(() => {}));

        const wrapper = mountWithPlugins(CallbackPage, {
            global: { plugins: [pinia], mocks: { $router: { replace: vi.fn() }, $route: { query: { code: 'c', state: 'the-state' } } } },
        });
        await flushPromises();

        expect(wrapper.text()).toContain('Signing you on');
        expect(failureOf(wrapper).exists()).toBe(false);
    });
});

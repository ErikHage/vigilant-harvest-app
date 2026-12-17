import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import { PkceSignOnError } from '@feral-auth/pkce-client';
import CallbackPage from '@/components/views/CallbackPage.vue';
import { useAuthenticationStore } from '@/store';
import { rememberDestination } from '@/utils/sign-on-destination';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled } from '../../../helpers/fields';

// The page as feral-authentication sends the browser back to it, with
// `search`. `completes` is what the store's completeSignOn resolves or
// rejects with: @feral-auth/pkce-client, under it, has its own tests
async function arriveWith(search, completes = Promise.resolve()) {
    window.history.replaceState({}, '', `/callback${search}`);
    const pinia = createTestingPinia();
    const store = useAuthenticationStore(pinia);
    store.completeSignOn.mockReturnValue(completes);
    const $router = { replace: vi.fn() };

    const wrapper = mountWithPlugins(CallbackPage, {
        global: { plugins: [pinia], mocks: { $router } },
    });
    await flushPromises();
    return { wrapper, store, $router };
}

const refusedWith = (reason, error) =>
    Promise.reject(new PkceSignOnError(reason, `refused: ${reason}`, { error }));

const failureOf = wrapper => wrapper.findComponent({ name: 'FrAlert' });

describe('CallbackPage', () => {
    afterEach(() => {
        sessionStorage.clear();
        window.history.replaceState({}, '', '/');
        vi.restoreAllMocks();
    });

    describe('when the sign-on completes', () => {
        it("completes it with the page's query string, and goes to the dashboard", async () => {
            const { store, $router } = await arriveWith('?code=a-code&state=the-state');

            expect(store.completeSignOn).toHaveBeenCalledWith('?code=a-code&state=the-state');
            expect($router.replace).toHaveBeenCalledWith('/dashboard');
        });

        it('goes where the visit was going when the guard sent it to sign on', async () => {
            rememberDestination('/dashboard/plants');

            const { $router } = await arriveWith('?code=a-code&state=the-state');

            expect($router.replace).toHaveBeenCalledWith('/dashboard/plants');
        });
    });

    describe("when it doesn't", () => {
        it.each([
            ['refused', 'access_denied', "feral-authentication refused: you don't have access to Vigilant Harvest"],
            ['refused', 'invalid_request', 'feral-authentication refused: invalid_request'],
            ['unknown_request', undefined, 'this answer is not for a sign-on this tab started'],
            ['no_code', undefined, 'feral-authentication sent no code'],
            ['rejected', 'invalid_grant', 'the code was refused'],
            ['unavailable', undefined, "feral-authentication couldn't be reached"],
        ])('says why, and stays, for %s %s', async (reason, error, message) => {
            const { wrapper, $router } = await arriveWith('?state=the-state', refusedWith(reason, error));

            expect(failureOf(wrapper).text()).toContain("Couldn't sign you on");
            expect(failureOf(wrapper).text()).toContain(message);
            expect($router.replace).not.toHaveBeenCalled();
        });

        it('says something went wrong for any other failure', async () => {
            const { wrapper } = await arriveWith('?code=a-code&state=the-state', Promise.reject(new Error('boom')));

            expect(failureOf(wrapper).text()).toContain('something went wrong');
        });

        it('offers to sign on again', async () => {
            const { wrapper, store } = await arriveWith('?state=the-state', refusedWith('no_code'));

            await buttonLabelled(wrapper, 'Sign on again').trigger('click');

            expect(store.startSignOn).toHaveBeenCalledTimes(1);
        });
    });

    it('says it is signing on while the code is redeemed', async () => {
        const { wrapper } = await arriveWith('?code=a-code&state=the-state', new Promise(() => {}));

        expect(wrapper.text()).toContain('Signing you on');
        expect(failureOf(wrapper).exists()).toBe(false);
    });
});

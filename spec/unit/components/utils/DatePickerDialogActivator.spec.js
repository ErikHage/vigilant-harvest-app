import { flushPromises } from '@vue/test-utils';
// The picker is a v-date-picker still, from the gap list: the library has no one-date picker
import { VDatePicker } from 'vuetify/components';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled } from '../../../helpers/fields';
import { dialogTitled, findDialog } from '../../../helpers/dialogs';
import DatePickerDialogActivator from '@/components/utils/DatePickerDialogActivator.vue';

function mountActivator(props) {
    return mountWithPlugins(DatePickerDialogActivator, {
        props: { title: 'Sown on', onSubmit: vi.fn(), ...props },
        attachTo: document.body,
    });
}

async function open(wrapper) {
    await wrapper.find('button').trigger('click');
    await flushPromises();
    return dialogTitled('Sown on');
}

async function pick(wrapper, date) {
    wrapper.findComponent(VDatePicker).vm.$emit('update:modelValue', date);
    await flushPromises();
}

describe('DatePickerDialogActivator', () => {
    it('shows a calendar button, and opens on a click', async () => {
        const wrapper = mountActivator();
        await flushPromises();
        expect(wrapper.find('button .mdi-calendar').exists()).toBe(true);
        expect(wrapper.find('button').attributes('aria-label')).toBe('Sown on');
        expect(findDialog('Sown on')).toBeUndefined();

        await open(wrapper);

        expect(findDialog('Sown on')).toBeDefined();
    });

    it("opens from a caller's own activator, in place of the button", async () => {
        const wrapper = mountWithPlugins(DatePickerDialogActivator, {
            props: { title: 'Sown on', onSubmit: vi.fn() },
            slots: { activator: '<template #activator="{ open }"><span class="own" @click="open">Pick</span></template>' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(wrapper.find('button').exists()).toBe(false);

        await wrapper.find('.own').trigger('click');
        await flushPromises();

        expect(findDialog('Sown on')).toBeDefined();
        wrapper.unmount();
    });

    it('disables the button when told to', () => {
        const wrapper = mountActivator({ disabled: true });

        expect(wrapper.find('button').attributes('disabled')).toBeDefined();
    });

    it('submits the picked date, and closes', async () => {
        const wrapper = mountActivator();
        const dialog = await open(wrapper);
        const picked = new Date(2026, 2, 15);

        await pick(wrapper, picked);
        await buttonLabelled(dialog, 'Confirm').trigger('click');
        await flushPromises();

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(picked);
        expect(findDialog('Sown on')).toBeUndefined();
    });

    it('submits the date it was given, if none is picked', async () => {
        const date = new Date(2026, 2, 1);
        const wrapper = mountActivator({ date });
        const dialog = await open(wrapper);

        await buttonLabelled(dialog, 'Confirm').trigger('click');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(date);
    });

    it('closes on Cancel without submitting', async () => {
        const wrapper = mountActivator();
        const dialog = await open(wrapper);

        await buttonLabelled(dialog, 'Cancel').trigger('click');
        await flushPromises();

        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();
        expect(findDialog('Sown on')).toBeUndefined();
    });

    // Back to the date it was given (backlog A13)
    it('forgets a cancelled date the next time it opens', async () => {
        const given = new Date(2026, 2, 1);
        const cancelled = new Date(2026, 2, 20);
        const wrapper = mountActivator({ date: given });
        const dialog = await open(wrapper);
        await pick(wrapper, cancelled);
        await buttonLabelled(dialog, 'Cancel').trigger('click');
        await flushPromises();

        await buttonLabelled(await open(wrapper), 'Confirm').trigger('click');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(given);
    });

    // The date is read once, when the component is created
    // (backlog A21)
    it('opens on a new date given after it was created', async () => {
        const wrapper = mountActivator({ date: new Date(2026, 2, 1) });
        await wrapper.setProps({ date: new Date(2026, 3, 1) });

        await buttonLabelled(await open(wrapper), 'Confirm').trigger('click');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(new Date(2026, 3, 1));
    });
});

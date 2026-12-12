import { flushPromises } from '@vue/test-utils';
import { httpError } from '../../../helpers/http-errors';
import { createTestingPinia } from '@pinia/testing';
import { FrDialog, FrSelect, FrText } from '@feral-auth/vue-components';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled } from '../../../helpers/fields';
import { dialogTitled, findDialog } from '../../../helpers/dialogs';
import { waitOutReopenLock } from '../../../helpers/action-dialogs';
import ManagePlantSchedulesDialog from '@/components/plants/ManagePlantSchedulesDialog.vue';
import { useActivitySchedulesStore } from '@/store';

const beans = { activityScheduleId: 'schedule-1', name: 'Beans', description: 'Feed every two weeks' };
const pests = { activityScheduleId: 'schedule-2', name: 'Pest watch', description: 'Neem weekly' };
const compost = { activityScheduleId: 'schedule-3', name: 'Compost', description: 'Top-dress in spring' };

async function mountDialog(props) {
    const pinia = createTestingPinia({ initialState: { 'activity-schedules': { schedules: [beans, pests, compost] } } });
    const wrapper = mountWithPlugins(ManagePlantSchedulesDialog, {
        props: { plantName: 'Provider bush bean', assignedSchedules: [beans], onSubmit: vi.fn(), ...props },
        global: { plugins: [pinia] },
        attachTo: document.body,
    });
    await flushPromises();
    return { wrapper, store: useActivitySchedulesStore(pinia) };
}

// The plant's name is the dialog's subtitle
const title = 'Manage Schedules';

async function open(wrapper) {
    await buttonLabelled(wrapper, 'Manage Schedules').trigger('click');
    await flushPromises();
    return dialogTitled(title);
}

// The names and descriptions listed as assigned, or as pending addition
function listed(dialog, list) {
    const shown = dialog.find(`.${list}-schedules`);
    return shown.exists() ? shown.findAll('.fr-list-item')
        .map(item => item.findAllComponents(FrText).map(text => text.text()))
        .filter(texts => texts.length > 0) : [];
}

const struck = dialog => dialog.find('.assigned-schedules .pending-remove').exists();

const addSelect = wrapper => wrapper.findAllComponents(FrSelect).find(select => select.props('label') === 'Select schedule');

async function add(wrapper, dialog, schedule) {
    await addSelect(wrapper).setValue(schedule);
    await buttonLabelled(dialog, 'Add').trigger('click');
    await flushPromises();
}

describe('ManagePlantSchedulesDialog', () => {
    it('loads the schedules', async () => {
        const { store } = await mountDialog();

        expect(store.fetchSchedules).toHaveBeenCalledTimes(1);
    });

    it("opens on the plant's assigned schedules", async () => {
        const { wrapper } = await mountDialog();

        const dialog = await open(wrapper);

        expect(dialog).toBeDefined();
        expect(wrapper.findComponent(FrDialog).props('subtitle')).toBe('Provider bush bean');
        expect(listed(dialog, 'assigned')).toEqual([['Beans', 'Feed every two weeks']]);
    });

    it('says when none are assigned', async () => {
        const { wrapper } = await mountDialog({ assignedSchedules: [] });

        const dialog = await open(wrapper);

        expect(dialog.text()).toContain('No schedules currently assigned');
    });

    it('offers only the schedules not assigned or pending', async () => {
        const { wrapper } = await mountDialog();
        const dialog = await open(wrapper);
        expect(addSelect(wrapper).props('options')).toEqual([pests, compost]);

        await add(wrapper, dialog, pests);

        expect(addSelect(wrapper).props('options')).toEqual([compost]);
    });

    it('disables Add until a schedule is chosen, and Save until something changes', async () => {
        const { wrapper } = await mountDialog();
        const dialog = await open(wrapper);

        expect(buttonLabelled(dialog, 'Add').attributes('disabled')).toBeDefined();
        expect(buttonLabelled(dialog, 'Save').attributes('disabled')).toBeDefined();

        await addSelect(wrapper).setValue(pests);

        expect(buttonLabelled(dialog, 'Add').attributes('disabled')).toBeUndefined();
    });

    it('lists an added schedule as pending, and can take it back', async () => {
        const { wrapper } = await mountDialog();
        const dialog = await open(wrapper);

        await add(wrapper, dialog, pests);

        expect(dialog.text()).toContain('Pending addition');
        expect(listed(dialog, 'pending')).toEqual([['Pest watch', 'Neem weekly']]);
        expect(addSelect(wrapper).props('modelValue')).toBeNull();

        await buttonLabelled(dialog, "Don't add Pest watch").trigger('click');
        await flushPromises();

        expect(dialog.text()).not.toContain('Pending addition');
    });

    it('strikes out a schedule marked for removal, and can take it back', async () => {
        const { wrapper } = await mountDialog();
        const dialog = await open(wrapper);

        await buttonLabelled(dialog, 'Remove Beans').trigger('click');
        expect(struck(dialog)).toBe(true);
        expect(buttonLabelled(dialog, 'Save').attributes('disabled')).toBeUndefined();

        await buttonLabelled(dialog, 'Keep Beans').trigger('click');
        expect(struck(dialog)).toBe(false);
    });

    it('saves the ids to assign and unassign, then closes', async () => {
        const { wrapper } = await mountDialog();
        const dialog = await open(wrapper);
        await add(wrapper, dialog, compost);
        await buttonLabelled(dialog, 'Remove Beans').trigger('click');

        await buttonLabelled(dialog, 'Save').trigger('click');
        await flushPromises();

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(['schedule-3'], ['schedule-1']);
        expect(findDialog(title)).toBeUndefined();
    });

    // A failed save keeps it open, with the changes, and it says the save failed
    it('stays open, and says so, when the save fails', async () => {
        const { wrapper } = await mountDialog({ onSubmit: vi.fn().mockRejectedValue(httpError(500)) });
        const dialog = await open(wrapper);
        await add(wrapper, dialog, compost);
        const caught = vi.fn();
        wrapper.vm.$.appContext.config.errorHandler = caught;

        await buttonLabelled(dialog, 'Save').trigger('click');
        await flushPromises();

        expect(caught).not.toHaveBeenCalled();
        expect(document.body.textContent).toContain("Couldn't save. Try again.");
        expect(findDialog(title)).toBeDefined();
    });

    it('drops the changes on Cancel, and closes', async () => {
        const { wrapper } = await mountDialog();
        let dialog = await open(wrapper);
        await add(wrapper, dialog, compost);
        await buttonLabelled(dialog, 'Remove Beans').trigger('click');

        await buttonLabelled(dialog, 'Cancel').trigger('click');
        await flushPromises();
        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();
        expect(findDialog(title)).toBeUndefined();

        await waitOutReopenLock();
        dialog = await open(wrapper);
        expect(dialog.text()).not.toContain('Pending addition');
        expect(struck(dialog)).toBe(false);
    });

    it('starts again when the assigned schedules change', async () => {
        const { wrapper } = await mountDialog();

        await wrapper.setProps({ assignedSchedules: [beans, pests] });
        const dialog = await open(wrapper);

        expect(listed(dialog, 'assigned').map(([name]) => name)).toEqual(['Beans', 'Pest watch']);
    });
});

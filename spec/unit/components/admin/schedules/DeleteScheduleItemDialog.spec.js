import { flushPromises } from '@vue/test-utils';
import { FrListItem } from '@feral-auth/vue-components';
import { httpError } from '../../../../helpers/http-errors';
import { mountWithPlugins } from '../../../../helpers/mount';
import { buttonLabelled, inputLabelled } from '../../../../helpers/fields';
import { dialogTitled } from '../../../../helpers/dialogs';
import { isOpen, press } from '../../../../helpers/action-dialogs';
import { aScheduleItem } from '../../../../helpers/schedules';
import DeleteScheduleItemDialog from '@/components/admin/schedules/DeleteScheduleItemDialog.vue';

// An error thrown by a handler goes to `errorHandler`, as an app's would
function mountDialog({ errorHandler, ...props } = {}) {
    return mountWithPlugins(DeleteScheduleItemDialog, {
        props: { scheduleItem: aScheduleItem(), onSubmit: vi.fn(), ...props },
        attachTo: document.body,
        global: errorHandler ? { config: { errorHandler } } : {},
    });
}

// Its button is a bare bin icon, named Delete item
async function open(wrapper) {
    await buttonLabelled(wrapper, 'Delete item').trigger('click');
    await flushPromises();
    return dialogTitled('Delete Schedule Item');
}

const details = wrapper => wrapper.findAllComponents(FrListItem).map(item => [item.props('title'), item.props('subtitle')]);

async function confirm(dialog) {
    await inputLabelled(dialog, 'I want to delete this item').setValue(true);
    await flushPromises();
}

describe('DeleteScheduleItemDialog', () => {
    // The page shows the rule as text; here it's shown as stored
    it('shows the item: its activity, subcategory, rule, dates and notes', async () => {
        const wrapper = mountDialog();
        await open(wrapper);

        expect(details(wrapper)).toEqual([
            ['Activity type', 'Fertilize'],
            ['Subcategory', 'Blood Meal'],
            ['Recurrence', 'every 2 weeks'],
            ['Date(s)', 'May 1 - Sep 30'],
            ['Notes', 'Side-dress the tomatoes'],
        ]);
    });

    it('leaves out a subcategory and notes the item has none of', async () => {
        const wrapper = mountDialog({ scheduleItem: aScheduleItem({ subType: null, notes: null, endDate: '05-01' }) });
        await open(wrapper);

        expect(details(wrapper).map(([title]) => title)).toEqual(['Activity type', 'Recurrence', 'Date(s)']);
        expect(details(wrapper)[2][1]).toBe('May 1');
    });

    it('enables Delete only once confirmed', async () => {
        const dialog = await open(mountDialog());
        expect(buttonLabelled(dialog, 'Delete').attributes('disabled')).toBeDefined();

        await confirm(dialog);

        expect(buttonLabelled(dialog, 'Delete').attributes('disabled')).toBeUndefined();
    });

    it("submits the item's id, then closes, unconfirmed for next time", async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await confirm(dialog);

        await press(dialog, 'Delete');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith('item-1');
        expect(isOpen()).toBe(false);
        dialog = await open(wrapper);
        expect(buttonLabelled(dialog, 'Delete').attributes('disabled')).toBeDefined();
    });

    it('closes on Delete with no onSubmit given', async () => {
        const dialog = await open(mountDialog({ onSubmit: undefined }));
        await confirm(dialog);

        await press(dialog, 'Delete');

        expect(isOpen()).toBe(false);
    });

    it('closes on Cancel, unconfirmed, without submitting', async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await confirm(dialog);

        await press(dialog, 'Cancel');

        expect(isOpen()).toBe(false);
        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();
        dialog = await open(wrapper);
        expect(buttonLabelled(dialog, 'Delete').attributes('disabled')).toBeDefined();
    });

    // A failed delete keeps it open, and it says the delete failed
    it('stays open, and says so, when the delete fails', async () => {
        const errorHandler = vi.fn();
        const wrapper = mountDialog({ errorHandler, onSubmit: vi.fn().mockRejectedValue(httpError(500)) });
        const dialog = await open(wrapper);
        await confirm(dialog);

        await press(dialog, 'Delete');

        expect(errorHandler).not.toHaveBeenCalled();
        expect(document.body.textContent).toContain("Couldn't delete. Try again.");
        expect(isOpen()).toBe(true);
    });
});

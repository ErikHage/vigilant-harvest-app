import { flushPromises } from '@vue/test-utils';
import { httpError } from '../../../../../helpers/http-errors';
import { FrSelect } from '@feral-auth/vue-components';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { buttonLabelled } from '../../../../../helpers/fields';
import { dialogTitled } from '../../../../../helpers/dialogs';
import { calendarDay, dayShown, openCalendar, pickDay } from '../../../../../helpers/date-fields';
import { aSaveInFlight, isOpen, openAction, press } from '../../../../../helpers/action-dialogs';
import AddActivityLogEntryDialog from '@/components/views/dashboard/garden/AddActivityLogEntryDialog.vue';

// A short version of the list the log shares with the schedules
const activityTypes = [
    { id: 1, name: 'Fertilize', subTypes: [{ id: 1, name: 'Miracle Grow' }, { id: 2, name: 'CalMag' }] },
    { id: 2, name: 'Treatment', subTypes: [{ id: 1, name: 'Neem Oil' }] },
];
const calMag = activityTypes[0].subTypes[1];

// The dialog reads the clock when it's created, and again when it resets,
// for its default entry date. An error thrown by a handler goes to
// `errorHandler`, as an app's would
function mountDialog({ now = '2026-07-04T10:00:00', errorHandler, ...props } = {}) {
    vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] });
    return mountWithPlugins(AddActivityLogEntryDialog, {
        props: { activityTypes, onSubmit: vi.fn(), onCancel: vi.fn(), ...props },
        attachTo: document.body,
        global: errorHandler ? { config: { errorHandler } } : {},
    });
}

const open = wrapper => openAction(wrapper, 'Log Activity', 'Log Activity');

const select = (wrapper, label) => wrapper.findAllComponents(FrSelect).find(s => s.props('label') === label);

// The date, as the dialog shows it beside its calendar button
// The entry date, as the dialog's field shows it
const shownDate = dialog => dayShown(dialog, 'activity-entry-date');

async function choose(wrapper, label, value) {
    await select(wrapper, label).setValue(value);
    await flushPromises();
}


describe('AddActivityLogEntryDialog', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('opens from Log Activity, on today, with nothing chosen', async () => {
        const wrapper = mountDialog();
        const dialog = await open(wrapper);

        expect(shownDate(dialog)).toBe('Jul 4, 2026');
        expect(select(wrapper, 'Activity').props('options')).toEqual(activityTypes);
        expect(select(wrapper, 'Activity').props('modelValue')).toBeNull();
        // The activity is the type itself: the tests choose it, so check the select hands back one
        expect(select(wrapper, 'Activity').props('returnObject')).toBe(true);
        expect(select(wrapper, 'SubType').props('options')).toEqual([]);
        expect(dialog.find('textarea').element.value).toBe('');
    });

    it('offers no activities when given none', async () => {
        const wrapper = mountDialog({ activityTypes: undefined });
        await open(wrapper);

        expect(select(wrapper, 'Activity').props('options')).toEqual([]);
    });

    it("offers the chosen activity's subtypes", async () => {
        const wrapper = mountDialog();
        await open(wrapper);

        await choose(wrapper, 'Activity', activityTypes[0]);

        expect(select(wrapper, 'SubType').props('options')).toEqual(activityTypes[0].subTypes);
        // As with the activity, the select hands back the subtype itself
        expect(select(wrapper, 'SubType').props('optionLabel')).toBe('name');
        expect(select(wrapper, 'SubType').props('returnObject')).toBe(true);
    });

    it('clears the subtype when the activity changes', async () => {
        const wrapper = mountDialog();
        await open(wrapper);
        await choose(wrapper, 'Activity', activityTypes[0]);
        await choose(wrapper, 'SubType', calMag);

        await choose(wrapper, 'Activity', activityTypes[1]);

        expect(select(wrapper, 'SubType').props('modelValue')).toBeNull();
        expect(select(wrapper, 'SubType').props('options')).toEqual(activityTypes[1].subTypes);
    });

    it('submits the date, the activity by name, its subtype by name and the comments, and closes', async () => {
        const wrapper = mountDialog();
        const dialog = await open(wrapper);
        await pickDay(dialog, 'activity-entry-date', '2026-07-01');
        await choose(wrapper, 'Activity', activityTypes[0]);
        await choose(wrapper, 'SubType', calMag);
        await dialog.find('textarea').setValue('Tomatoes only');

        await press(dialog, 'Confirm');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith({
            entryDate: '2026-07-01T00:00:00',
            activityType: 'Fertilize',
            subType: 'CalMag',
            comments: 'Tomatoes only',
        });
        expect(isOpen()).toBe(false);
    });

    it('submits a null subtype when none is chosen', async () => {
        const wrapper = mountDialog();
        await open(wrapper);
        await choose(wrapper, 'Activity', activityTypes[1]);

        await press(dialogTitled('Log Activity'), 'Confirm');

        expect(wrapper.props('onSubmit').mock.calls[0][0]).toMatchObject({ activityType: 'Treatment', subType: null, comments: '' });
    });

    // An entry date is the user's wall-clock time, sent and returned with no
    // timezone, so a New York evening's entry stays on that evening
    it('sends the moment of a default date, as its local wall-clock time', async () => {
        const wrapper = mountDialog({ now: '2026-07-04T21:30:00' });
        await open(wrapper);
        await choose(wrapper, 'Activity', activityTypes[0]);

        await press(dialogTitled('Log Activity'), 'Confirm');

        expect(wrapper.props('onSubmit').mock.calls[0][0].entryDate).toBe('2026-07-04T21:30:00');
    });

    it('starts afresh after a submit', async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await pickDay(dialog, 'activity-entry-date', '2026-07-01');
        await choose(wrapper, 'Activity', activityTypes[0]);
        await choose(wrapper, 'SubType', calMag);
        await dialog.find('textarea').setValue('Tomatoes only');
        await press(dialog, 'Confirm');

        dialog = await open(wrapper);

        expect(shownDate(dialog)).toBe('Jul 4, 2026');
        expect(select(wrapper, 'Activity').props('modelValue')).toBeNull();
        expect(select(wrapper, 'SubType').props('modelValue')).toBeNull();
        expect(dialog.find('textarea').element.value).toBe('');
    });

    it('clears the entry on Cancel, without submitting', async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await choose(wrapper, 'Activity', activityTypes[0]);
        await dialog.find('textarea').setValue('never mind');

        await press(dialog, 'Cancel');

        expect(isOpen()).toBe(false);
        expect(wrapper.props('onCancel')).toHaveBeenCalledTimes(1);
        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();
        dialog = await open(wrapper);
        expect(select(wrapper, 'Activity').props('modelValue')).toBeNull();
        expect(dialog.find('textarea').element.value).toBe('');
    });

    // The service requires an activity (backlog A26)
    it('offers Confirm only once an activity is chosen', async () => {
        const wrapper = mountDialog();
        const dialog = await open(wrapper);
        await dialog.find('textarea').setValue('Tomatoes only');
        expect(buttonLabelled(dialog, 'Confirm').attributes('disabled')).toBeDefined();

        await choose(wrapper, 'Activity', activityTypes[0]);

        expect(buttonLabelled(dialog, 'Confirm').attributes('disabled')).toBeUndefined();
    });

    // After a submit the dialog goes back to today, and so does its calendar,
    // which marks today, not the day last picked (backlog A21)
    it('opens its picker on today after a submit', async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await pickDay(dialog, 'activity-entry-date', '2026-07-01');
        await choose(wrapper, 'Activity', activityTypes[0]);
        await press(dialog, 'Confirm');

        expect(wrapper.props('onSubmit')).toHaveBeenCalled();

        dialog = await open(wrapper);
        await openCalendar(dialog, 'activity-entry-date');

        expect(shownDate(dialog)).toBe('Jul 4, 2026');
        expect(calendarDay('activity-entry-date', '2026-07-04').getAttribute('aria-pressed')).toBe('true');
        expect(calendarDay('activity-entry-date', '2026-07-01').getAttribute('aria-pressed')).toBe('false');
    });

    // Not the day the page was opened (backlog A22)
    it('opens on the day it is opened', async () => {
        const wrapper = mountDialog();
        vi.setSystemTime(new Date('2026-07-05T08:00:00'));

        const dialog = await open(wrapper);

        expect(shownDate(dialog)).toBe('Jul 5, 2026');
    });

    it('waits for the save, open', async () => {
        const wrapper = mountDialog({ onSubmit: aSaveInFlight() });
        const dialog = await open(wrapper);
        await choose(wrapper, 'Activity', activityTypes[0]);

        await press(dialog, 'Confirm');

        expect(wrapper.props('onSubmit')).toHaveBeenCalled();
        expect(isOpen()).toBe(true);
    });

    it('stays open, with the entry, and says so, when the save fails', async () => {
        const wrapper = mountDialog({ onSubmit: vi.fn().mockRejectedValue(httpError(500)) });
        const dialog = await open(wrapper);
        await choose(wrapper, 'Activity', activityTypes[0]);

        await press(dialog, 'Confirm');

        expect(isOpen()).toBe(true);
        expect(document.body.textContent).toContain("Couldn't save. Try again.");
        expect(select(wrapper, 'Activity').props('modelValue')).toEqual(activityTypes[0]);
    });
});

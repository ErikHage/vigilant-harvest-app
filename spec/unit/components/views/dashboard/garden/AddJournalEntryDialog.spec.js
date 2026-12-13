import { httpError } from '../../../../../helpers/http-errors';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { buttonLabelled } from '../../../../../helpers/fields';
import { dialogTitled } from '../../../../../helpers/dialogs';
import { calendarDay, dayShown, openCalendar, pickDay } from '../../../../../helpers/date-fields';
import { aSaveInFlight, isOpen, openAction, press } from '../../../../../helpers/action-dialogs';
import AddJournalEntryDialog from '@/components/views/dashboard/garden/AddJournalEntryDialog.vue';

// The dialog reads the clock when it's created, and again when it resets,
// for its default entry date
function mountDialog({ now = '2026-07-04T10:00:00', ...props } = {}) {
    vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] });
    return mountWithPlugins(AddJournalEntryDialog, {
        props: { onSubmit: vi.fn(), onCancel: vi.fn(), ...props },
        attachTo: document.body,
    });
}

const open = wrapper => openAction(wrapper, 'Record Entry', 'Record Journal Entry');

// The date, as the dialog shows it beside its calendar button
// The entry date, as the dialog's field shows it
const shownDate = dialog => dayShown(dialog, 'journal-entry-date');


describe('AddJournalEntryDialog', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('opens from Record Entry, on today, with no text', async () => {
        const dialog = await open(mountDialog());

        expect(shownDate(dialog)).toBe('Jul 4, 2026');
        expect(dialog.find('textarea').element.value).toBe('');
    });

    it('submits the date and the text, and closes', async () => {
        const wrapper = mountDialog();
        const dialog = await open(wrapper);
        await pickDay(dialog, 'journal-entry-date', '2026-07-01');
        await dialog.find('textarea').setValue('Beans up.\nPeas slow.');

        await press(dialog, 'Confirm');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith({
            entryDate: '2026-07-01T00:00:00',
            entry: 'Beans up.\nPeas slow.',
        });
        expect(isOpen()).toBe(false);
    });

    it('shows a picked date', async () => {
        const wrapper = mountDialog();
        const dialog = await open(wrapper);

        await pickDay(dialog, 'journal-entry-date', '2026-07-01');

        expect(shownDate(dialog)).toBe('Jul 1, 2026');
    });

    // An entry date is the user's wall-clock time, sent and returned with no
    // timezone, so a New York evening's entry stays on that evening
    it('sends the moment of a default date, as its local wall-clock time', async () => {
        const wrapper = mountDialog({ now: '2026-07-04T21:30:00' });
        const dialog = await open(wrapper);
        await dialog.find('textarea').setValue('Beans up.');

        await press(dialog, 'Confirm');

        expect(wrapper.props('onSubmit').mock.calls[0][0].entryDate).toBe('2026-07-04T21:30:00');
    });

    // The service would store an empty entry, which the journal shows as a
    // blank one for the day (backlog B28)
    it.each([[''], ['   ']])('offers Confirm only once there is text, not for %j', async text => {
        const dialog = await open(mountDialog());
        await dialog.find('textarea').setValue(text);
        expect(buttonLabelled(dialog, 'Confirm').attributes('disabled')).toBeDefined();

        await dialog.find('textarea').setValue('Beans up.');

        expect(buttonLabelled(dialog, 'Confirm').attributes('disabled')).toBeUndefined();
    });

    it('starts afresh after a submit', async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await pickDay(dialog, 'journal-entry-date', '2026-07-01');
        await dialog.find('textarea').setValue('Beans up.');
        await press(dialog, 'Confirm');

        dialog = await open(wrapper);

        expect(shownDate(dialog)).toBe('Jul 4, 2026');
        expect(dialog.find('textarea').element.value).toBe('');
    });

    it('clears the entry on Cancel, without submitting', async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await pickDay(dialog, 'journal-entry-date', '2026-07-01');
        await dialog.find('textarea').setValue('never mind');

        await press(dialog, 'Cancel');

        expect(isOpen()).toBe(false);
        expect(wrapper.props('onCancel')).toHaveBeenCalledTimes(1);
        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();
        dialog = await open(wrapper);
        expect(shownDate(dialog)).toBe('Jul 4, 2026');
        expect(dialog.find('textarea').element.value).toBe('');
    });

    // After a submit the dialog goes back to today, and so does its calendar,
    // which marks today, not the day last picked (backlog A21)
    it('opens its picker on today after a submit', async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await pickDay(dialog, 'journal-entry-date', '2026-07-01');
        await dialog.find('textarea').setValue('Beans up.');
        await press(dialog, 'Confirm');
        expect(wrapper.props('onSubmit')).toHaveBeenCalled();

        dialog = await open(wrapper);
        await openCalendar(dialog, 'journal-entry-date');

        expect(shownDate(dialog)).toBe('Jul 4, 2026');
        expect(calendarDay('journal-entry-date', '2026-07-04').getAttribute('aria-pressed')).toBe('true');
        expect(calendarDay('journal-entry-date', '2026-07-01').getAttribute('aria-pressed')).toBe('false');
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
        await dialog.find('textarea').setValue('Beans up.');

        await press(dialog, 'Confirm');

        expect(wrapper.props('onSubmit')).toHaveBeenCalled();
        expect(isOpen()).toBe(true);
    });

    it('stays open, with the entry, and says so, when the save fails', async () => {
        const wrapper = mountDialog({ onSubmit: vi.fn().mockRejectedValue(httpError(500)) });
        const dialog = await open(wrapper);
        await dialog.find('textarea').setValue('Beans up.');

        await press(dialog, 'Confirm');

        expect(isOpen()).toBe(true);
        expect(document.body.textContent).toContain("Couldn't save. Try again.");
        expect(dialogTitled('Record Journal Entry').find('textarea').element.value).toBe('Beans up.');
    });
});

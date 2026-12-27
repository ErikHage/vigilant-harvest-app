import { httpError } from '../../../helpers/http-errors';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled, inputLabelled } from '../../../helpers/fields';
import { dayShown, pickDay } from '../../../helpers/date-fields';
import { aSaveInFlight, isOpen, openAction, press } from '../../../helpers/action-dialogs';
import StartPlantingActionDialog from '@/components/plantings/StartPlantingActionDialog.vue';

const planting = { plantingId: 'planting-1', name: 'Early beans' };

// The dialog reads the clock when it opens, for its default sow date
function mountDialog({ now = '2026-03-15T10:00:00', ...props } = {}) {
    vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] });
    return mountWithPlugins(StartPlantingActionDialog, {
        props: { planting, onSubmit: vi.fn(), ...props },
        attachTo: document.body,
    });
}

const open = wrapper => openAction(wrapper, 'Start', 'Start Planting');

// Opened, with a number sown, which Confirm needs
async function openWithANumber(wrapper) {
    const dialog = await open(wrapper);
    await inputLabelled(dialog, 'Number Sown').setValue('6');
    return dialog;
}

// The date, as the dialog's field shows it
const shownDate = dialog => dayShown(dialog, 'start-sow-date');

// Picks `day`, YYYY-MM-DD, from the field's calendar
const overrideDate = (dialog, day) => pickDay(dialog, 'start-sow-date', day);

describe('StartPlantingActionDialog', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('starts on today, with no number yet, so no Confirm', async () => {
        const dialog = await open(mountDialog());

        expect(shownDate(dialog)).toBe('Mar 15, 2026');
        expect(inputLabelled(dialog, 'Number Sown').element.value).toBe('');
        expect(buttonLabelled(dialog, 'Confirm').attributes('disabled')).toBeDefined();
    });

    // A planting always has a number once it is started, and 0 is none: the
    // service refuses it
    it.each([['0', true], ['-1', true], ['1.5', true], ['', true], ['1', false]])(
        'given "%s", withholds Confirm: %s', async (typed, withheld) => {
            const wrapper = mountDialog();
            const dialog = await open(wrapper);

            await inputLabelled(dialog, 'Number Sown').setValue(typed);

            expect(buttonLabelled(dialog, 'Confirm').attributes('disabled') !== undefined).toBe(withheld);
        });

    it('submits a START action with the number sown, the date and the comment, and closes', async () => {
        const wrapper = mountDialog();
        const dialog = await open(wrapper);
        await inputLabelled(dialog, 'Number Sown').setValue('24');
        await overrideDate(dialog, '2026-03-12');
        await dialog.find('textarea').setValue('Heat mat');

        await press(dialog, 'Confirm');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith('START', {
            sowDate: '2026-03-12',
            numberSown: 24,
            comment: 'Heat mat',
        });
        expect(isOpen()).toBe(false);
    });

    // Not the day the page was opened (backlog A22)
    it('starts on the day it is opened', async () => {
        const wrapper = mountDialog();
        vi.setSystemTime(new Date('2026-03-16T08:00:00'));

        const dialog = await open(wrapper);

        expect(shownDate(dialog)).toBe('Mar 16, 2026');
    });

    it('shows an overridden date', async () => {
        const wrapper = mountDialog();
        const dialog = await open(wrapper);

        await overrideDate(dialog, '2026-03-12');

        expect(shownDate(dialog)).toBe('Mar 12, 2026');
    });

    // The sow date is the user's own day, as YYYY-MM-DD, so a New York
    // evening, already the next day in UTC, is sown that day (backlog A22)
    it('sends a New York evening as that day', async () => {
        const wrapper = mountDialog({ now: '2026-11-07T21:30:00' });

        await press(await openWithANumber(wrapper), 'Confirm');

        expect(wrapper.props('onSubmit').mock.calls[0][1].sowDate).toBe('2026-11-07');
    });

    it('closes on Cancel without submitting', async () => {
        const wrapper = mountDialog();

        await press(await open(wrapper), 'Cancel');

        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();
        expect(isOpen()).toBe(false);
    });

    // (backlog A13)
    it('forgets a cancelled entry the next time it opens', async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await inputLabelled(dialog, 'Number Sown').setValue('24');
        await press(dialog, 'Cancel');

        dialog = await open(wrapper);

        expect(inputLabelled(dialog, 'Number Sown').element.value).toBe('');
    });

    it('waits for the start, open', async () => {
        const wrapper = mountDialog({ onSubmit: aSaveInFlight() });

        await press(await openWithANumber(wrapper), 'Confirm');

        expect(wrapper.props('onSubmit')).toHaveBeenCalled();
        expect(isOpen()).toBe(true);
    });

    it('stays open, and says so, when the start fails', async () => {
        const wrapper = mountDialog({ onSubmit: vi.fn().mockRejectedValue(httpError(500)) });

        await press(await openWithANumber(wrapper), 'Confirm');

        expect(isOpen()).toBe(true);
        expect(document.body.textContent).toContain("Couldn't save. Try again.");
    });
});

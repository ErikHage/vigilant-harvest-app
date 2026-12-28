import { flushPromises } from '@vue/test-utils';
import { FrDateField, FrSegmentedControl, FrSelect } from '@feral-auth/vue-components';
import { apiError, noAnswer, serviceErrorBody } from '../../../helpers/http-errors';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled, inputLabelled } from '../../../helpers/fields';
import { dayShown, pickDay } from '../../../helpers/date-fields';
import { isOpen, openAction, press } from '../../../helpers/action-dialogs';
import { dialogTitled } from '../../../helpers/dialogs';
import { tableHeaders, tableRows } from '../../../helpers/tables';
import BulkPlantingActionDialog from '@/components/planning/BulkPlantingActionDialog.vue';

// Plantings as GET /planning/:year lists them. plantingDay is a day of the
// year: in 2027, 135 is May 15 and 355 is December 21
const beans = { plantingId: 'planting-1', plantingName: 'Early beans', plantName: 'Provider', currentStatus: 'CREATED', plantingDay: 135 };
const peas = { plantingId: 'planting-2', plantingName: 'Peas', plantName: 'Sugar Ann', currentStatus: 'CREATED', plantingDay: 355 };
const sungold = { plantingId: 'planting-3', plantingName: 'Sungold', plantName: 'Cherry', currentStatus: 'STARTED', numberSown: 12 };
const plots = () => [{ plotId: 'plot-2', friendlyName: 'south bed' }, { plotId: 'plot-1', friendlyName: 'North bed' }];

const DATE = 'bulk-action-date';
const TARGET = 'bulk-action-target-date';

function mountDialog({ now = '2026-05-10T22:15:00', ...props } = {}) {
    vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] });
    return mountWithPlugins(BulkPlantingActionDialog, {
        props: { plantings: [beans, peas], plots: plots(), year: 2027, plantingDay: '2027-05-15', onSubmit: vi.fn(), ...props },
        attachTo: document.body,
    });
}

const open = wrapper => openAction(wrapper, 'Bulk action', 'Bulk Action');

async function openFor(wrapper, action) {
    const dialog = await open(wrapper);
    await buttonLabelled(dialog, action).trigger('click');
    await flushPromises();
    return dialog;
}

const numberInput = (dialog, title, name) => dialog.find(`input[aria-label="${title}: ${name}"]`);
const canGoOn = (dialog, label = 'Next') => buttonLabelled(dialog, label).attributes('disabled') === undefined;
const shared = dialog => dialog.findAll('dl dt').map((term, i) => [term.text(), dialog.findAll('dl dd')[i].text()]);

// To the review of a comment, the shortest way there
async function reviewComment(wrapper) {
    const dialog = await openFor(wrapper, 'Comment');
    await dialog.find('textarea').setValue('Fed today');
    await press(dialog, 'Next');
    return dialog;
}

describe('BulkPlantingActionDialog', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('opens only with a planting selected', async () => {
        const wrapper = mountDialog({ plantings: [] });
        expect(buttonLabelled(wrapper, 'Bulk action').attributes('disabled')).toBeDefined();

        await wrapper.setProps({ plantings: [beans] });

        expect(buttonLabelled(wrapper, 'Bulk action').attributes('disabled')).toBeUndefined();
    });

    it('offers the actions every planting can take, and says why not the others', async () => {
        const wrapper = mountDialog({ plantings: [beans, sungold] });
        const dialog = await open(wrapper);

        const offered = wrapper.findComponent(FrSegmentedControl).props('options');
        expect(offered.filter(action => !action.disabled).map(action => action.label)).toEqual(['Plant', 'Reschedule', 'Comment']);
        expect(dialog.findAll('.action-reason').map(reason => reason.text())).toEqual([
            'Start: 1 of 2 has already been started',
            "Retire: 1 of 2 hasn't been started",
        ]);
        expect(canGoOn(dialog)).toBe(false);
    });

    it('starts each planting with its own number, on the day picked', async () => {
        const wrapper = mountDialog();
        const dialog = await openFor(wrapper, 'Start');
        // a New York evening is that day, not the next in UTC
        expect(dayShown(dialog, DATE)).toBe('May 10, 2026');

        await numberInput(dialog, 'Number Sown', 'Early beans').setValue('6');
        expect(canGoOn(dialog)).toBe(false);
        await numberInput(dialog, 'Number Sown', 'Peas').setValue('0');
        expect(canGoOn(dialog)).toBe(false);
        await numberInput(dialog, 'Number Sown', 'Peas').setValue('20');
        await pickDay(dialog, DATE, '2026-05-08');
        await dialog.find('textarea').setValue('Under lights');
        await press(dialog, 'Next');

        const review = dialogTitled('Start 2 plantings?');
        expect(shared(review)).toEqual([['Date sown', 'May 8, 2026'], ['Comment', 'Under lights']]);
        expect(tableHeaders(review)).toEqual(['Planting', 'Plant', 'Number Sown']);
        expect(tableRows(review)).toEqual([['Early beans', 'Provider', '6'], ['Peas', 'Sugar Ann', '20']]);
        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();

        await press(review, 'Confirm');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledExactlyOnceWith(
            'START',
            { sowDate: '2026-05-08', comment: 'Under lights' },
            [{ plantingId: 'planting-1', numberSown: 6 }, { plantingId: 'planting-2', numberSown: 20 }]);
        expect(isOpen()).toBe(false);
    });

    it('sets every number at once, and one can still be changed', async () => {
        const wrapper = mountDialog();
        const dialog = await openFor(wrapper, 'Start');
        expect(buttonLabelled(dialog, 'Set all').attributes('disabled')).toBeDefined();

        await inputLabelled(dialog, 'Set all to').setValue('6');
        await press(dialog, 'Set all');
        await numberInput(dialog, 'Number Sown', 'Peas').setValue('9');
        await press(dialog, 'Next');

        expect(tableRows(dialog).map(row => row[2])).toEqual(['6', '9']);
    });

    it('plants all that were sown, asking only for a number none has', async () => {
        const wrapper = mountDialog({ plantings: [sungold, beans] });
        const dialog = await openFor(wrapper, 'Plant');
        expect(wrapper.findComponent(FrSelect).props('options').map(plot => plot.friendlyName)).toEqual(['North bed', 'south bed']);
        expect(numberInput(dialog, 'Number Planted', 'Sungold').exists()).toBe(false);
        expect(tableRows(dialog)[0]).toEqual(['Sungold', '12']);

        await numberInput(dialog, 'Number Planted', 'Early beans').setValue('30');
        expect(canGoOn(dialog)).toBe(false); // no plot yet
        await wrapper.findComponent(FrSelect).setValue('plot-1');
        await press(dialog, 'Next');

        expect(shared(dialog)).toEqual([['Plot', 'North bed'], ['Date planted', 'May 10, 2026']]);
        expect(tableRows(dialog).map(row => row[2])).toEqual(['12', '30']);
        await press(dialog, 'Confirm');

        // Sungold's number is the service's to know, so it isn't sent
        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(
            'PLANT',
            { transplantDate: '2026-05-10', plotId: 'plot-1', comment: null },
            [{ plantingId: 'planting-3' }, { plantingId: 'planting-1', numberTransplanted: 30 }]);
    });

    // the year's planting day opens the calendar in the plan's year, not today's
    it('reschedules to a day of the plan\'s year, its planting day until one is picked', async () => {
        const wrapper = mountDialog({ plantings: [beans, sungold] });
        const dialog = await openFor(wrapper, 'Reschedule');
        expect(dayShown(dialog, TARGET)).toBe('May 15, 2027');
        const field = wrapper.findAllComponents(FrDateField).find(found => found.props('id') === TARGET);
        expect([field.props('min'), field.props('max')]).toEqual(['2027-01-01', '2027-12-31']);

        await pickDay(dialog, TARGET, '2027-05-22');
        await press(dialog, 'Next');

        const review = dialogTitled('Reschedule 2 plantings?');
        expect(shared(review)).toEqual([['New planting day', 'May 22, 2027']]);
        expect(tableHeaders(review)).toEqual(['Planting', 'Plant']);
        await press(review, 'Confirm');
        expect(wrapper.props('onSubmit')).toHaveBeenCalledExactlyOnceWith(
            'RESCHEDULE',
            { targetPlantingDate: '2027-05-22', comment: null },
            [{ plantingId: 'planting-1' }, { plantingId: 'planting-3' }]);
    });

    it.each([
        // out of the year, which the service refuses
        ['Later', '2', 2, '2 weeks later', ['May 29, 2027', 'Jan 4, 2028']],
        ['Earlier', '1', -1, '1 week earlier', ['May 8, 2027', 'Dec 14, 2027']],
    ])('shifts plantings %s by %s, and shows the new day of each', async (direction, typed, shiftWeeks, says, days) => {
        const wrapper = mountDialog();
        const dialog = await openFor(wrapper, 'Reschedule');
        await press(dialog, 'By weeks');
        expect(dialog.find(`[id="${TARGET}"]`).exists()).toBe(false);
        await press(dialog, direction);
        await inputLabelled(dialog, 'Weeks').setValue(typed);
        await dialog.find('textarea').setValue('Cold spring');
        await press(dialog, 'Next');

        expect(shared(dialog)).toEqual([['Move', says], ['Comment', 'Cold spring']]);
        expect(tableHeaders(dialog)).toEqual(['Planting', 'Plant', 'New Planting Day']);
        expect(tableRows(dialog).map(cells => cells[2])).toEqual(days);
        await press(dialog, 'Confirm');
        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(
            'RESCHEDULE',
            { shiftWeeks, comment: 'Cold spring' },
            [{ plantingId: 'planting-1' }, { plantingId: 'planting-2' }]);
    });

    it.each([['', false], ['0', false], ['1.5', false], ['53', false], ['52', true]])(
        'shifts by whole weeks, up to a year: "%s" is one of them: %s', async (typed, ok) => {
            const dialog = await openFor(mountDialog(), 'Reschedule');
            await press(dialog, 'By weeks');
            await inputLabelled(dialog, 'Weeks').setValue(typed);

            expect(canGoOn(dialog)).toBe(ok);
        });

    it('needs a day picked, when the year has no planting day', async () => {
        const dialog = await openFor(mountDialog({ plantingDay: null }), 'Reschedule');

        expect(canGoOn(dialog)).toBe(false);
    });

    it('retires with only a comment to give, and no numbers', async () => {
        const wrapper = mountDialog({ plantings: [sungold] });
        const dialog = await openFor(wrapper, 'Retire');
        expect(dialog.find('table').exists()).toBe(false);

        await press(dialog, 'Next');

        const review = dialogTitled('Retire 1 planting?');
        expect(tableHeaders(review)).toEqual(['Planting', 'Plant']);
        await press(review, 'Confirm');
        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith('RETIRE', { comment: null }, [{ plantingId: 'planting-3' }]);
    });

    it('comments only with something to say', async () => {
        const wrapper = mountDialog();
        const dialog = await openFor(wrapper, 'Comment');
        expect(canGoOn(dialog)).toBe(false);
        await dialog.find('textarea').setValue('   ');
        expect(canGoOn(dialog)).toBe(false);

        await dialog.find('textarea').setValue('Fed today');
        await press(dialog, 'Next');
        await press(dialog, 'Confirm');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(
            'COMMENT', { comment: 'Fed today' }, [{ plantingId: 'planting-1' }, { plantingId: 'planting-2' }]);
    });

    it('goes back with what was entered, sending nothing', async () => {
        const wrapper = mountDialog();
        const dialog = await reviewComment(wrapper);

        await press(dialog, 'Back');

        expect(dialogTitled('Bulk Action').find('textarea').element.value).toBe('Fed today');
        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();
    });

    it('is sent once, and can\'t be left, while it saves', async () => {
        let finish;
        const wrapper = mountDialog({ onSubmit: vi.fn(() => new Promise(resolve => { finish = resolve; })) });
        const dialog = await reviewComment(wrapper);

        await press(dialog, 'Confirm');
        await wrapper.vm.handleConfirm(); // a second click that beat the button's loading

        expect(wrapper.props('onSubmit')).toHaveBeenCalledTimes(1);
        expect(buttonLabelled(dialog, 'Back').attributes('disabled')).toBeDefined();
        expect(buttonLabelled(dialog, 'Cancel').attributes('disabled')).toBeDefined();

        finish();
        await flushPromises();
        expect(isOpen()).toBe(false);
    });

    it.each([
        [apiError(400, serviceErrorBody(400, 'Can\'t COMMENT: "Peas" is RETIRED')), 'Nothing was saved. Can\'t COMMENT: "Peas" is RETIRED'],
        [apiError(500), 'Nothing was saved. Try again.'],
        [noAnswer(), 'No answer, so this may have been saved. Cancel, and check the plan before trying again.'],
    ])('stays on the review, and says so, when it fails %#', async (failure, says) => {
        const wrapper = mountDialog({ onSubmit: vi.fn().mockRejectedValueOnce(failure) });
        const dialog = await reviewComment(wrapper);

        await press(dialog, 'Confirm');

        expect(dialogTitled('Comment 2 plantings?').find('.fr-alert').text()).toBe(says);

        // and Confirm tries again
        await press(dialog, 'Confirm');
        expect(wrapper.props('onSubmit')).toHaveBeenCalledTimes(2);
        expect(isOpen()).toBe(false);
    });

    it('forgets a cancelled entry, and acts on what is selected when it opens', async () => {
        const wrapper = mountDialog();
        await press(await reviewComment(wrapper), 'Cancel');
        expect(wrapper.emitted('cancel')).toHaveLength(1);
        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();
        await wrapper.setProps({ plantings: [sungold] });
        vi.setSystemTime(new Date('2026-05-11T08:00:00'));

        const dialog = await openFor(wrapper, 'Plant');

        expect(dialog.find('textarea').element.value).toBe('');
        expect(tableRows(dialog)).toEqual([['Sungold', '12']]);
        expect(dayShown(dialog, DATE)).toBe('May 11, 2026');
    });
});

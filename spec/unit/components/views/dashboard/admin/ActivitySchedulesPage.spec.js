import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import ActivitySchedulesPage from '@/components/views/dashboard/admin/ActivitySchedulesPage.vue';
import { useActivitySchedulesStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { apiError, serviceErrorBody } from '../../../../../helpers/http-errors';
import { buttonLabelled, inputLabelled } from '../../../../../helpers/fields';
import { dialogTitled } from '../../../../../helpers/dialogs';
import { isOpen, openAction, press } from '../../../../../helpers/action-dialogs';
import { aSchedule } from '../../../../../helpers/schedules';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

// As GET /activity-schedules sends them
const schedules = [
    aSchedule(),
    aSchedule({ activityScheduleId: 'schedule-2', name: 'Peppers', description: 'Calcium monthly', items: [] }),
];

// An error thrown by a render goes to `errorHandler`, as an app's would
async function mountPage({ state = {}, errorHandler } = {}) {
    const pinia = createTestingPinia({ initialState: { 'activity-schedules': { schedules, ...state } } });
    const store = useActivitySchedulesStore(pinia);
    const $router = { push: vi.fn() };
    const wrapper = mountWithPlugins(ActivitySchedulesPage, {
        global: { plugins: [pinia], mocks: { $router }, ...(errorHandler ? { config: { errorHandler } } : {}) },
        attachTo: document.body,
    });
    await flushPromises();
    return { wrapper, store, $router };
}

const rows = wrapper => wrapper.findAll('tbody tr').filter(row => row.findAll('td').length === 2)
    .map(row => row.findAll('td').map(cell => cell.text()));
const count = wrapper => wrapper.find('.count').text();

async function filterBy(wrapper, text) {
    await inputLabelled(wrapper, 'Filter schedules').setValue(text);
    await flushPromises();
}

async function createSchedule(wrapper) {
    const dialog = await openAction(wrapper, 'Create Activity Schedule', 'Create Activity Schedule');
    await inputLabelled(dialog, 'Activity Schedule Name').setValue('Squash');
    await inputLabelled(dialog, 'Description').setValue('Watch for borers');
    await press(dialog, 'Create');
}

describe('ActivitySchedulesPage', () => {
    it('loads the schedules', async () => {
        const { store } = await mountPage();

        expect(store.fetchSchedules).toHaveBeenCalledTimes(1);
    });

    it('lists the schedules as they come, with their descriptions', async () => {
        const { wrapper } = await mountPage();

        expect(rows(wrapper)).toEqual([['Tomatoes', 'Feed every two weeks'], ['Peppers', 'Calcium monthly']]);
        expect(count(wrapper)).toBe('2 of 2 activity schedules');
    });

    // as the link it replaced did, rather than squeezing the description
    it("wraps a long name in its button, from the button's start", async () => {
        const { wrapper } = await mountPage();

        const name = wrapper.find('tbody tr td .fr-btn');
        expect(name.classes()).toEqual(expect.arrayContaining(['fr-btn--wrap', 'fr-btn--start']));
    });

    it('filters by name or description, in any case', async () => {
        const { wrapper } = await mountPage();

        await filterBy(wrapper, 'CALCIUM');

        expect(rows(wrapper)).toEqual([['Peppers', 'Calcium monthly']]);
        expect(count(wrapper)).toBe('1 of 2 activity schedules');
    });

    // Each on its own: "Tomatoes" and "Feed" don't make "oesfee" (backlog
    // B32)
    it("doesn't match across the name and the description", async () => {
        const { wrapper } = await mountPage();

        await filterBy(wrapper, 'oesfee');

        expect(rows(wrapper).map(([name]) => name)).not.toContain('Tomatoes');
    });

    it('says when nothing matches', async () => {
        const { wrapper } = await mountPage();

        await filterBy(wrapper, 'zzz');

        expect(rows(wrapper)).toEqual([]);
        expect(wrapper.text()).toContain('No schedules found');
    });

    // A description is optional, to the service and, since F3, to the app
    // (backlog B32)
    it('filters a schedule with no description by its name', async () => {
        const errorHandler = vi.fn();
        const { wrapper } = await mountPage({ state: { schedules: [aSchedule({ description: null })] }, errorHandler });

        await filterBy(wrapper, 'tom');

        expect(errorHandler).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('1 of 1 activity schedules');
    });

    it("goes to a schedule's details from its name", async () => {
        const { wrapper, $router } = await mountPage();

        await buttonLabelled(wrapper, 'Peppers').trigger('click');

        expect($router.push).toHaveBeenCalledWith({ name: 'ActivityScheduleDetailsPage', params: { activityScheduleId: 'schedule-2' } });
    });

    it("shows the schedules' load error", async () => {
        const { wrapper } = await mountPage({ state: { schedulesLoadError: 'error fetching activity schedules' } });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching activity schedules']);
    });

    it('creates a schedule, then reloads', async () => {
        const { wrapper, store } = await mountPage();

        await createSchedule(wrapper);

        expect(store.createSchedule).toHaveBeenCalledWith({ name: 'Squash', description: 'Watch for borers' });
        expect(store.fetchSchedules).toHaveBeenCalledTimes(2);
        expect(isOpen()).toBe(false);
    });

    // createSchedule gives a toast, and rejects, so the dialog, which waits for the
    // page's handler, stays open and says why
    it('keeps the dialog open, and says why, when the save fails', async () => {
        const { wrapper, store } = await mountPage();
        store.createSchedule.mockImplementation(async () => {
            throw apiError(400, serviceErrorBody(400, 'name is required'));
        });

        await createSchedule(wrapper);

        expect(isOpen()).toBe(true);
        expect(dialogTitled('Create Activity Schedule').text()).toContain('name is required');
        expect(store.fetchSchedules).toHaveBeenCalledTimes(1);
    });
});

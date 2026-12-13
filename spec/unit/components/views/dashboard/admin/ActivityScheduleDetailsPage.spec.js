import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import ActivityScheduleDetailsPage from '@/components/views/dashboard/admin/ActivityScheduleDetailsPage.vue';
import EditScheduleDialog from '@/components/admin/schedules/EditScheduleDialog.vue';
import AddScheduleItemDialog from '@/components/admin/schedules/AddScheduleItemDialog.vue';
import EditScheduleItemDialog from '@/components/admin/schedules/EditScheduleItemDialog.vue';
import DeleteScheduleItemDialog from '@/components/admin/schedules/DeleteScheduleItemDialog.vue';
import { useActivitySchedulesStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { apiError, serviceErrorBody } from '../../../../../helpers/http-errors';
import { activityTypes, aSchedule, aScheduleItem } from '../../../../../helpers/schedules';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

const items = [
    aScheduleItem(),
    aScheduleItem({ entryId: 'item-2', activityType: 'Treatment', subType: null, recurrenceRule: null, startDate: '06-15', endDate: '06-15', notes: null }),
];

async function mountPage({ schedule = aSchedule({ items }), routeId = 'schedule-1', state = {} } = {}) {
    const pinia = createTestingPinia({
        initialState: { 'activity-schedules': { selectedActivitySchedule: schedule, activityTypes, ...state } },
    });
    const store = useActivitySchedulesStore(pinia);
    const wrapper = mountWithPlugins(ActivityScheduleDetailsPage, {
        global: {
            plugins: [pinia],
            mocks: { $route: { params: { activityScheduleId: routeId } } },
            // Each dialog has its own spec; here only what they're given matters
            stubs: { EditScheduleDialog: true, AddScheduleItemDialog: true, EditScheduleItemDialog: true, DeleteScheduleItemDialog: true },
        },
    });
    await flushPromises();
    return { wrapper, store };
}

// Each item row: its activity and subcategory, its rule as text and as
// stored, its dates, and its notes
const rows = wrapper => wrapper.findAll('tbody tr').filter(row => row.findAll('td').length === 5).map(row => {
    const [activity, recurrence, dates, notes] = row.findAll('td');
    return [
        activity.findAll('.activity, .subtype').map(line => line.text()),
        recurrence.find('.rule').exists() ? [recurrence.find('.rule-words').text(), recurrence.find('.rule').text()] : recurrence.text(),
        dates.text(),
        notes.text(),
    ];
});

describe('ActivityScheduleDetailsPage', () => {
    it("loads the route's schedule, then the activity types", async () => {
        const { store } = await mountPage();

        expect(store.getScheduleById).toHaveBeenCalledWith('schedule-1');
        expect(store.fetchActivityTypes).toHaveBeenCalledTimes(1);
    });

    it('heads the page with the schedule, its description and how many items it has', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.find('h1').text()).toBe('Tomatoes');
        expect(wrapper.text()).toContain('Feed every two weeks');
        expect(wrapper.find('.schedule-card .description').text()).toBe('Feed every two weeks');
        expect(wrapper.find('.schedule-card .item-count').text()).toBe('2');
    });

    it('lists the items: activity, rule as text and as stored, dates and notes, with dashes for what they lack', async () => {
        const { wrapper } = await mountPage();

        expect(rows(wrapper)).toEqual([
            [['Fertilize', 'Blood Meal'], ['every 2 weeks', 'RRULE:FREQ=WEEKLY;INTERVAL=2'], 'May 1 - Sep 30', 'Side-dress the tomatoes'],
            [['Treatment'], '—', 'Jun 15', '—'],
        ]);
    });

    it('says when there are no items', async () => {
        const { wrapper } = await mountPage({ schedule: aSchedule({ items: [] }) });

        expect(wrapper.text()).toContain('No items yet — add one to get started');
    });

    it('gives the dialogs the schedule, the activity types and each item', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.findComponent(EditScheduleDialog).props('activitySchedule')).toMatchObject({ activityScheduleId: 'schedule-1' });
        expect(wrapper.findComponent(AddScheduleItemDialog).props('activityTypes')).toEqual(activityTypes);
        expect(wrapper.findAllComponents(EditScheduleItemDialog).map(d => d.props('scheduleItem').entryId)).toEqual(['item-1', 'item-2']);
        expect(wrapper.findAllComponents(EditScheduleItemDialog)[0].props('activityTypes')).toEqual(activityTypes);
        expect(wrapper.findAllComponents(DeleteScheduleItemDialog).map(d => d.props('scheduleItem').entryId)).toEqual(['item-1', 'item-2']);
    });

    it("shows the activity types' load error", async () => {
        const { wrapper } = await mountPage({ state: { activityTypesLoadError: 'error fetching activity types' } });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching activity types']);
    });

    it("shows only the load error when the schedule didn't load", async () => {
        const { wrapper } = await mountPage({
            schedule: null,
            state: { scheduleLoadError: 'error fetching activity schedule by id: schedule-1' },
        });

        expect(wrapper.text()).toBe('error fetching activity schedule by id: schedule-1');
    });

    // The store still holds the last schedule viewed until the fetch returns,
    // and for good if it fails (backlog A15)
    it('shows no other schedule while the one in its address loads', async () => {
        const { wrapper } = await mountPage({ routeId: 'schedule-2' });

        expect(wrapper.find('h1').exists()).toBe(false);
        expect(wrapper.text()).not.toContain('Tomatoes');
    });

    describe('saving', () => {
        it('updates the schedule, without reloading: the store keeps what the service sends back', async () => {
            const { wrapper, store } = await mountPage();
            const schedule = { activityScheduleId: 'schedule-1', name: 'Peppers', description: 'Feed weekly' };

            await wrapper.findComponent(EditScheduleDialog).props('onSubmit')(schedule);

            expect(store.updateSchedule).toHaveBeenCalledWith(schedule);
            expect(store.getScheduleById).toHaveBeenCalledTimes(1);
        });

        it("adds an item to the route's schedule, then reloads", async () => {
            const { wrapper, store } = await mountPage();
            const item = { activityType: 'Treatment', subType: 'Neem Oil', notes: 'Undersides' };

            await wrapper.findComponent(AddScheduleItemDialog).props('onSubmit')(item);
            await flushPromises();

            expect(store.addScheduleItem).toHaveBeenCalledWith('schedule-1', item);
            expect(store.getScheduleById).toHaveBeenCalledTimes(2);
            expect(store.fetchActivityTypes).toHaveBeenCalledTimes(2);
        });

        it("deletes an item from the route's schedule, then reloads", async () => {
            const { wrapper, store } = await mountPage();

            await wrapper.findAllComponents(DeleteScheduleItemDialog)[1].props('onSubmit')('item-2');
            await flushPromises();

            expect(store.deleteScheduleItem).toHaveBeenCalledWith('schedule-1', 'item-2');
            expect(store.getScheduleById).toHaveBeenCalledTimes(2);
        });

        // The edit dialog submits the item without its schedule's id, so the
        // page adds the route's; it once patched
        // /activity-schedules/undefined/schedule-items/item-1 (backlog A30)
        it("updates an item with its schedule's id, then reloads", async () => {
            const { wrapper, store } = await mountPage();
            const submitted = { entryId: 'item-1', activityType: 'Fertilize', subType: 'Bone Meal', notes: 'Side-dress' };

            await wrapper.findAllComponents(EditScheduleItemDialog)[0].props('onSubmit')(submitted);
            await flushPromises();

            expect(store.updateScheduleItem).toHaveBeenCalledWith({ ...submitted, activityScheduleId: 'schedule-1' });
            expect(store.getScheduleById).toHaveBeenCalledTimes(2);
        });

        // The store's actions give a toast, and reject, so each handler rejects,
        // without reloading, and its dialog, which waits for it, stays open
        it.each([
            ['the schedule', 'updateSchedule', w => w.findComponent(EditScheduleDialog)],
            ['a new item', 'addScheduleItem', w => w.findComponent(AddScheduleItemDialog)],
            ['an item', 'updateScheduleItem', w => w.findAllComponents(EditScheduleItemDialog)[0]],
            ['a deletion', 'deleteScheduleItem', w => w.findAllComponents(DeleteScheduleItemDialog)[0]],
        ])('rejects when saving %s fails, so its dialog stays open', async (_, action, dialog) => {
            const { wrapper, store } = await mountPage();
            const err = apiError(400, serviceErrorBody(400, `refused ${action}`));
            store[action].mockImplementation(async () => {
                throw err;
            });
            const reloads = store.getScheduleById.mock.calls.length;

            await expect(dialog(wrapper).props('onSubmit')({ entryId: 'item-1' })).rejects.toBe(err);
            await flushPromises();

            expect(store.getScheduleById).toHaveBeenCalledTimes(reloads);
        });
    });
});

import { createPinia, setActivePinia } from 'pinia';
import { useActivitySchedulesStore } from '@/store';
import activitySchedulesApi from '@/api/activity-schedules-api';
import { httpError } from '../../helpers/http-errors';
import { lastMessage, messages } from '../../helpers/notifications';
import { signedOnWith } from '../../helpers/sign-in';

vi.mock('@/api/activity-schedules-api');

const schedule = { activityScheduleId: 'schedule-1', name: 'Tomatoes', description: 'Feed every two weeks' };
const item = { activityScheduleId: 'schedule-1', entryId: 'item-1', activityType: 'Fertilize' };
const activityTypes = [{ id: 1, name: 'Fertilize', subTypes: [] }];

describe('useActivitySchedulesStore', () => {
    let store;
    let consoleError;

    beforeEach(() => {
        localStorage.clear();
        signedOnWith('a-token');
        setActivePinia(createPinia());
        store = useActivitySchedulesStore();
        vi.useFakeTimers();
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.resetAllMocks();
        vi.restoreAllMocks();
    });

    it('starts with no schedules, none selected, and no activity types', () => {
        expect(store.schedules).toEqual([]);
        expect(store.selectedActivitySchedule).toBeNull();
        expect(store.activityTypes).toEqual([]);
    });

    describe.each([
        {
            action: 'fetchSchedules',
            args: [],
            api: 'listActivitySchedules',
            apiArgs: ['a-token'],
            result: [schedule],
            field: 'schedules',
            failure: 'error fetching activity schedules',
            loadError: 'schedulesLoadError',
        },
        {
            action: 'getScheduleById',
            args: ['schedule-1'],
            api: 'getScheduleById',
            apiArgs: ['a-token', 'schedule-1'],
            result: schedule,
            field: 'selectedActivitySchedule',
            failure: 'error fetching activity schedule by id: schedule-1',
            loadError: 'scheduleLoadError',
        },
        {
            action: 'updateSchedule',
            args: [schedule],
            api: 'updateActivitySchedule',
            apiArgs: ['a-token', schedule],
            result: { ...schedule, name: 'Peppers' },
            field: 'selectedActivitySchedule',
            failure: 'error updating activity schedule',
            // a save, so its dialog can stay open
            rejects: true,
        },
        {
            action: 'fetchActivityTypes',
            args: [],
            api: 'fetchActivityTypes',
            apiArgs: [],
            result: activityTypes,
            field: 'activityTypes',
            failure: 'error fetching activity types',
            loadError: 'activityTypesLoadError',
        },
    ])('$action', ({ action, args, api, apiArgs, result, field, failure, rejects = false, loadError = null }) => {
        it(`stores what the service returns in ${field}`, async () => {
            activitySchedulesApi[api].mockResolvedValue(result);

            await store[action](...args);

            expect(activitySchedulesApi[api]).toHaveBeenCalledWith(...apiArgs);
            expect(store[field]).toEqual(result);
            expect(messages()).toEqual([]);
        });

        // A load says so on the page, as its load error; a save in a toast
        it(`says so${loadError ? ` in ${loadError}` : ' in a toast'} and logs, keeping what it had, when it fails`, async () => {
            const err = httpError(500);
            activitySchedulesApi[api].mockRejectedValue(err);
            const before = store[field];

            const outcome = await store[action](...args).then(() => 'resolved', rejected => rejected);

            expect(outcome).toBe(rejects ? err : 'resolved');
            if (loadError) {
                expect(store[loadError]).toBe(failure);
                expect(messages()).toEqual([]);
            } else {
                expect(lastMessage()).toEqual({ color: 'error', text: failure });
            }
            expect(consoleError).toHaveBeenCalledWith(err);
            expect(store[field]).toEqual(before);
        });
    });

    describe.each([
        {
            action: 'createSchedule',
            args: [schedule],
            api: 'createActivitySchedule',
            apiArgs: ['a-token', schedule],
            failure: 'error adding activity schedule',
        },
        {
            action: 'addScheduleItem',
            args: ['schedule-1', item],
            api: 'addActivityScheduleItem',
            apiArgs: ['a-token', 'schedule-1', item],
            failure: 'error adding activity schedule item',
        },
        {
            action: 'updateScheduleItem',
            args: [item],
            api: 'updateActivityScheduleItem',
            apiArgs: ['a-token', item],
            failure: 'error updating activity schedule item',
        },
        {
            action: 'deleteScheduleItem',
            args: ['schedule-1', 'item-1'],
            api: 'deleteActivityScheduleItem',
            apiArgs: ['a-token', 'schedule-1', 'item-1'],
            failure: 'error deleting activity schedule item',
        },
    ])('$action', ({ action, args, api, apiArgs, failure }) => {
        it('calls the service, with no message and no reload', async () => {
            activitySchedulesApi[api].mockResolvedValue({});

            await store[action](...args);

            expect(activitySchedulesApi[api]).toHaveBeenCalledWith(...apiArgs);
            expect(activitySchedulesApi.listActivitySchedules).not.toHaveBeenCalled();
            expect(activitySchedulesApi.getScheduleById).not.toHaveBeenCalled();
            expect(messages()).toEqual([]);
        });

        // The dialog that called it stays open, and says why
        it('says so in a toast, logs, and rejects, when it fails', async () => {
            const err = httpError(400);
            activitySchedulesApi[api].mockRejectedValue(err);

            await expect(store[action](...args)).rejects.toBe(err);

            expect(lastMessage()).toEqual({ color: 'error', text: failure });
            expect(consoleError).toHaveBeenCalledWith(err);
        });
    });
});

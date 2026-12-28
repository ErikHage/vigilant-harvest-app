import { flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import { FrChip } from '@feral-auth/vue-components';
import PlanningPage from '@/components/views/dashboard/planning/PlanningPage.vue';
import BulkPlantingActionDialog from '@/components/planning/BulkPlantingActionDialog.vue';
import PlanningTable from '@/components/planning/PlanningTable.vue';
import PlanningTimeline from '@/components/planning/PlanningTimeline.vue';
import AddPlantingDialog from '@/components/plantings/AddPlantingDialog.vue';
import { usePlanningStore, usePlantingsStore, usePlantsStore, usePlotsStore } from '@/store';
import { mountWithPlugins } from '../../../../../helpers/mount';
import { buttonLabelled, inputLabelled } from '../../../../../helpers/fields';
import { loadErrorsShown } from '../../../../../helpers/load-errors';

const toStart = [{ plantingId: 'planting-1', plantingName: 'Sungold', plantName: 'Sungold tomato', plannedActionDay: 95, daysUntilAction: -5 }];
const toPlant = [{ plantingId: 'planting-2', plantingName: 'Early beans', plantName: 'Provider bush bean', plannedActionDay: 137, daysUntilAction: 37 }];

const plants = [{ plantId: 'plant-1', friendlyName: 'Provider bush bean' }];

// GET /planning/:year. The days are days of the year: 100 is April 10, 110
// is April 20 and 137 is May 17 in 2026. The service counts currentDay from the app's today,
// as its number in today's year, so the page doesn't read it
function planningDetails(overrides = {}) {
    return { plantingYear: 2026, lastFrostDay: 110, targetPlantingDay: 137, currentDay: 100, toStart: { plantings: toStart }, toPlant: { plantings: toPlant }, ...overrides };
}

// Today is April 10, 2026, unless a test says otherwise
async function mountPage({ plantingYear = 2026, today = '2026-04-10', state = {}, plantsState = {} } = {}) {
    vi.useFakeTimers({ now: new Date(`${today}T09:00:00`), toFake: ['Date'] });
    const pinia = createTestingPinia({
        initialState: {
            common: { plantingYear },
            planning: { planningDetails: planningDetails(), ...state },
            plants: { plants, ...plantsState },
        },
    });
    const store = usePlanningStore(pinia);
    const wrapper = mountWithPlugins(PlanningPage, { global: { plugins: [pinia] } });
    await flushPromises();
    return { wrapper, store, plantingsStore: usePlantingsStore(pinia), plotsStore: usePlotsStore(pinia), plantsStore: usePlantsStore(pinia) };
}

const chips = wrapper => wrapper.findAllComponents(FrChip).map(chip => [chip.text(), chip.props('color')]);

describe('PlanningPage', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("asks for the year's plan", async () => {
        const { wrapper, store } = await mountPage();

        expect(store.fetchPlanningDetailsByYear).toHaveBeenCalledWith(2026);
        expect(wrapper.find('h1').text()).toBe('Planting Plan - 2026');
    });

    it('shows nothing but the title until the plan loads', async () => {
        const { wrapper } = await mountPage({ state: { planningDetails: null } });

        expect(wrapper.findAllComponents(FrChip)).toHaveLength(0);
        expect(wrapper.findAllComponents(PlanningTable)).toHaveLength(0);
    });

    it('shows today, the last frost, the planting day, and the days until it', async () => {
        const { wrapper } = await mountPage();

        expect(chips(wrapper)).toEqual([
            ['Today: Apr 10', 'primary'],
            ['Last frost: Apr 20', 'primary'],
            ['Planting Day: May 17', 'primary'],
            ['37 days until planting!', 'success'],
        ]);
    });

    // Today's number, 100, is April 9 in 2028, and May 16 there is 767 days
    // away: the service's currentDay would say April 9, and 37 days
    it('shows today, and counts from it, in another year', async () => {
        const { wrapper } = await mountPage({ plantingYear: 2028 });

        expect(chips(wrapper)).toEqual([
            ['Today: Apr 10', 'primary'],
            ['Last frost: Apr 19', 'primary'],
            ['Planting Day: May 16', 'primary'],
            ['767 days until planting!', 'success'],
        ]);
    });

    // Past the planting day it counted down below zero, "-3 days until
    // planting!" (backlog B31)
    it.each([
        ['2026-04-17', '30 days until planting!', 'primary'],
        ['2026-05-10', '7 days until planting!', 'warning'],
        ['2026-05-16', '1 day until planting!', 'warning'],
        ['2026-05-17', 'Planting day is today!', 'danger'],
        ['2026-05-18', 'Planting day was 1 day ago', 'danger'],
        ['2026-05-20', 'Planting day was 3 days ago', 'danger'],
    ])('on %s, says "%s", in %s', async (today, countdown, colour) => {
        const { wrapper } = await mountPage({ today });

        expect(chips(wrapper)[3]).toEqual([countdown, colour]);
    });

    // It counted down to day 0, "0 days until planting!"
    it('shows a dash, and no countdown, for a planting day it was not given', async () => {
        const { wrapper } = await mountPage({ state: { planningDetails: planningDetails({ targetPlantingDay: undefined }) } });

        expect(chips(wrapper).map(([text]) => text)).toEqual(['Today: Apr 10', 'Last frost: Apr 20', 'Planting Day: —']);
    });

    it('lists what to start, by sowing day, and what to plant, by planting day', async () => {
        const { wrapper } = await mountPage();

        expect(wrapper.findAll('[role="tab"]').map(tab => tab.text())).toEqual(['To Start (1, 1 overdue)', 'To Plant (1)', 'Timeline']);
        // Only the chosen tab's table is mounted
        expect(wrapper.findAllComponents(PlanningTable)).toHaveLength(1);
        expect(wrapper.findComponent(PlanningTable).props()).toMatchObject({ items: toStart, year: 2026, lastFrostDay: 110, actionDayTitle: 'Sowing Day', showStage: false });

        await wrapper.findAll('[role="tab"]')[1].trigger('click');
        await flushPromises();

        expect(wrapper.findAllComponents(PlanningTable)).toHaveLength(1);
        expect(wrapper.findComponent(PlanningTable).props()).toMatchObject({ items: toPlant, year: 2026, lastFrostDay: 110, actionDayTitle: 'Planting Day', showStage: true });
    });

    describe('the timeline', () => {
        async function openTimeline() {
            const { wrapper } = await mountPage();
            await wrapper.findAll('[role="tab"]')[2].trigger('click');
            await flushPromises();
            return wrapper;
        }

        it('shows what to start and what to plant together, with nothing to tick', async () => {
            const wrapper = await openTimeline();

            expect(wrapper.findComponent(PlanningTimeline).props()).toEqual({ plan: planningDetails(), items: [...toStart, ...toPlant], year: 2026 });
            expect(wrapper.findAllComponents(PlanningTable)).toHaveLength(0);
            expect(wrapper.findAllComponents(BulkPlantingActionDialog)).toHaveLength(0);
            expect(wrapper.text()).not.toContain('selected');
            expect(wrapper.text()).not.toContain('Select all');
        });

        it('narrows to what the search matches, and says when nothing does', async () => {
            const wrapper = await openTimeline();

            await inputLabelled(wrapper, 'Search...').setValue('bean');
            expect(wrapper.findComponent(PlanningTimeline).props('items')).toEqual(toPlant);

            await inputLabelled(wrapper, 'Search...').setValue('kale');
            expect(wrapper.findAllComponents(PlanningTimeline)).toHaveLength(0);
            expect(wrapper.text()).toContain('No plantings match "kale".');
        });
    });

    describe('selecting plantings', () => {
        const [sungold, beans] = [...toStart, { ...toPlant[0], plantingId: 'planting-3' }];
        const two = { planningDetails: planningDetails({ toStart: { plantings: [sungold, beans] } }) };
        const dialog = wrapper => wrapper.findComponent(BulkPlantingActionDialog);
        const selected = wrapper => dialog(wrapper).props('plantings').map(planting => planting.plantingId);
        const select = (wrapper, ids) => wrapper.findComponent(PlanningTable).setValue(ids, 'selectedIds');

        it('starts with none, and no count, and gives the bulk action those ticked, with the plots', async () => {
            const { wrapper, plotsStore } = await mountPage({ state: two });
            expect(plotsStore.fetchPlots).toHaveBeenCalled();
            expect(selected(wrapper)).toEqual([]);
            expect(wrapper.text()).not.toContain('selected');

            await select(wrapper, ['planting-3']);

            expect(selected(wrapper)).toEqual(['planting-3']);
            expect(wrapper.text()).toContain('1 of 2 selected');
        });

        // the plan counts days; a reschedule needs the day itself
        it('gives the bulk action the year, and its planting day as a date', async () => {
            const { wrapper } = await mountPage({ plantingYear: 2028 });

            expect(dialog(wrapper).props()).toMatchObject({ year: 2028, plantingDay: '2028-05-16' });
        });

        it('has its buttons beside the search and Add planting', async () => {
            const { wrapper } = await mountPage({ state: two });
            const row = wrapper.find('.plan-actions');

            expect(['Add planting', 'Select all', 'Bulk action'].map(label => buttonLabelled(row, label).exists()))
                .toEqual([true, true, true]);
            expect(inputLabelled(row, 'Search...').exists()).toBe(true);
        });

        it('selects all, then none', async () => {
            const { wrapper } = await mountPage({ state: two });

            await buttonLabelled(wrapper, 'Select all').trigger('click');
            expect(selected(wrapper)).toEqual(['planting-1', 'planting-3']);

            await buttonLabelled(wrapper, 'Deselect all').trigger('click');
            expect(selected(wrapper)).toEqual([]);
        });

        it('forgets the selection on the other tab, and on coming back', async () => {
            const { wrapper } = await mountPage({ state: two });
            await select(wrapper, ['planting-1']);

            await wrapper.findAll('[role="tab"]')[1].trigger('click');
            await flushPromises();
            expect(selected(wrapper)).toEqual([]);
            await wrapper.findAll('[role="tab"]')[0].trigger('click');
            await flushPromises();

            expect(selected(wrapper)).toEqual([]);
            expect(wrapper.text()).not.toContain('selected');
        });

        it('performs the action, then clears the selection and loads the plan again', async () => {
            const { wrapper, store, plantingsStore } = await mountPage({ state: two });
            await select(wrapper, ['planting-1']);
            const args = ['START', { sowDate: '2026-04-10', comment: null }, [{ plantingId: 'planting-1', numberSown: 6 }]];

            await dialog(wrapper).props('onSubmit')(...args);
            await flushPromises();

            expect(plantingsStore.performBulkPlantingAction).toHaveBeenCalledWith(...args);
            expect(selected(wrapper)).toEqual([]);
            expect(store.fetchPlanningDetailsByYear).toHaveBeenCalledTimes(2);
        });

        // A refusal says the plan is out of date. It's loaded again once the
        // dialog is left, so the dialog keeps what it shows until then
        it('keeps the selection when the action fails, and loads the plan again on Cancel', async () => {
            const { wrapper, store, plantingsStore } = await mountPage({ state: two });
            await select(wrapper, ['planting-1']);
            const err = new Error('refused');
            plantingsStore.performBulkPlantingAction.mockRejectedValue(err);

            await expect(dialog(wrapper).props('onSubmit')('RETIRE', {}, [])).rejects.toBe(err);
            await flushPromises();
            expect(selected(wrapper)).toEqual(['planting-1']);
            expect(store.fetchPlanningDetailsByYear).toHaveBeenCalledTimes(1);

            dialog(wrapper).vm.$emit('cancel');
            dialog(wrapper).vm.$emit('cancel'); // a later one, with nothing failed since
            expect(store.fetchPlanningDetailsByYear).toHaveBeenCalledTimes(2);
        });

        it('drops a planting that has left the plan', async () => {
            const { wrapper, store } = await mountPage({ state: two });
            await select(wrapper, ['planting-1', 'planting-3']);

            store.planningDetails = planningDetails();
            await flushPromises();

            expect(selected(wrapper)).toEqual(['planting-1']);
        });
    });

    describe('searching', () => {
        const listed = [
            { ...toStart[0], plantingId: 'a', plantingName: 'South row', plantName: 'Sungold tomato' },
            { ...toStart[0], plantingId: 'b', plantingName: 'Beans, early', plantName: 'Provider' },
            { ...toStart[0], plantingId: 'c', plantingName: 'North row', plantName: 'Provider bush BEAN' },
        ];
        const three = { planningDetails: planningDetails({ toStart: { plantings: listed } }) };
        const search = (wrapper, text) => inputLabelled(wrapper, 'Search...').setValue(text);
        const shown = wrapper => wrapper.findComponent(PlanningTable).props('items').map(item => item.plantingId);
        const selected = wrapper => wrapper.findComponent(BulkPlantingActionDialog).props('plantings').map(item => item.plantingId);

        it("lists what matches a planting's or a plant's name, still counting them all on the tab", async () => {
            const { wrapper } = await mountPage({ state: three });

            await search(wrapper, 'bean');

            expect(shown(wrapper)).toEqual(['b', 'c']);
            expect(wrapper.find('[role="tab"]').text()).toBe('To Start (3, 3 overdue)');
        });

        it('says when nothing matches, and lists them all once cleared', async () => {
            const { wrapper } = await mountPage({ state: three });

            await search(wrapper, 'kale');
            expect(wrapper.findAllComponents(PlanningTable)).toHaveLength(0);
            expect(wrapper.text()).toContain('No plantings match "kale".');

            await search(wrapper, '');
            expect(shown(wrapper)).toEqual(['a', 'b', 'c']);
        });

        // No action takes in a planting that isn't on show
        it('keeps a hidden planting ticked, but out of the bulk action until it shows again', async () => {
            const { wrapper } = await mountPage({ state: three });
            await wrapper.findComponent(PlanningTable).setValue(['a', 'b'], 'selectedIds');

            await search(wrapper, 'bean');
            expect(selected(wrapper)).toEqual(['b']);
            expect(wrapper.text()).toContain('1 of 2 selected');

            await search(wrapper, '');
            expect(selected(wrapper)).toEqual(['a', 'b']);
        });

        it('selects all, and none, of what is on show', async () => {
            const { wrapper } = await mountPage({ state: three });
            await wrapper.findComponent(PlanningTable).setValue(['a'], 'selectedIds');
            await search(wrapper, 'bean');

            await buttonLabelled(wrapper, 'Select all').trigger('click');
            await search(wrapper, '');
            expect(selected(wrapper)).toEqual(['a', 'b', 'c']);

            await search(wrapper, 'bean');
            await buttonLabelled(wrapper, 'Deselect all').trigger('click');
            await search(wrapper, '');
            expect(selected(wrapper)).toEqual(['a']);
        });

        it('keeps a hidden planting ticked after an action on the others', async () => {
            const { wrapper } = await mountPage({ state: three });
            await wrapper.findComponent(PlanningTable).setValue(['a', 'b'], 'selectedIds');
            await search(wrapper, 'bean');

            await wrapper.findComponent(BulkPlantingActionDialog).props('onSubmit')('COMMENT', { comment: 'x' }, [{ plantingId: 'b' }]);
            await search(wrapper, '');

            expect(selected(wrapper)).toEqual(['a']);
        });
    });

    describe('adding a planting', () => {
        const dialog = wrapper => wrapper.findComponent(AddPlantingDialog);

        it("offers the plants, creates it in the plan's year, and loads the plan again", async () => {
            const { wrapper, store, plantingsStore, plantsStore } = await mountPage();
            expect(plantsStore.fetchPlants).toHaveBeenCalled();
            expect(dialog(wrapper).props()).toMatchObject({ show: false, plants });

            await buttonLabelled(wrapper, 'Add planting').trigger('click');
            expect(dialog(wrapper).props('show')).toBe(true);
            await dialog(wrapper).props('onSubmit')({ name: 'Fall beans', plantId: 'plant-1' });
            await flushPromises();

            expect(plantingsStore.createPlanting).toHaveBeenCalledWith({ name: 'Fall beans', plantId: 'plant-1', plantingYear: 2026 });
            expect(dialog(wrapper).props('show')).toBe(false);
            expect(store.fetchPlanningDetailsByYear).toHaveBeenCalledTimes(2);
        });

        it('stays open, without loading, when it fails, and closes on Cancel', async () => {
            const { wrapper, store, plantingsStore } = await mountPage();
            const err = new Error('refused');
            plantingsStore.createPlanting.mockRejectedValue(err);
            await buttonLabelled(wrapper, 'Add planting').trigger('click');

            await expect(dialog(wrapper).props('onSubmit')({})).rejects.toBe(err);
            expect(dialog(wrapper).props('show')).toBe(true);
            expect(store.fetchPlanningDetailsByYear).toHaveBeenCalledTimes(1);

            dialog(wrapper).props('onCancel')();
            await flushPromises();
            expect(dialog(wrapper).props('show')).toBe(false);
        });

        it("shows the plants store's load error", async () => {
            const { wrapper } = await mountPage({ plantsState: { plantsLoadError: 'error fetching plants' } });

            expect(loadErrorsShown(wrapper)).toEqual(['error fetching plants']);
        });
    });

    it("shows the planning store's load error", async () => {
        const { wrapper } = await mountPage({ state: { planningDetailsLoadError: 'error fetching planning details by year' } });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching planning details by year']);
    });
});

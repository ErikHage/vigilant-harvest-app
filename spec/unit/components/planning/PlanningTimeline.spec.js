import { FrTooltip } from '@feral-auth/vue-components';
import { mountWithPlugins } from '../../../helpers/mount';
import PlanningTimeline from '@/components/planning/PlanningTimeline.vue';

// Days of 2026: 93 is April 3, 105 April 15 and 135 May 15
const sungold = { plantingId: 'planting-1', plantingName: 'Sungold', plantName: 'Tomato', currentStatus: 'CREATED', sowingDay: 93, plantingDay: 135 };
const beans = { plantingId: 'planting-2', plantingName: 'Early beans', plantName: 'Provider', currentStatus: 'CREATED', plantingDay: 135 };
const plan = { lastFrostDay: 105, targetPlantingDay: 135 };

function mountTimeline(items = [sungold, beans]) {
    vi.useFakeTimers({ now: new Date('2026-04-10T09:00:00'), toFake: ['Date'] });
    const $router = { push: vi.fn() };
    const wrapper = mountWithPlugins(PlanningTimeline, { props: { plan, items, year: 2026 }, global: { mocks: { $router } } });
    return { wrapper, $router };
}

describe('PlanningTimeline', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('lists each planting with its plant, and a bar or a mark with its days', () => {
        const rows = mountTimeline().wrapper.findAll('.timeline-planting');

        expect(rows.map(row => row.find('.timeline-name').findAll('*').map(part => part.text())))
            .toEqual([['Sungold', 'Tomato'], ['Early beans', 'Provider']]);
        expect(rows.map(row => [row.find('.timeline-bar').exists(), row.find('.timeline-mark').exists()])).toEqual([[true, false], [false, true]]);
        expect(rows.map(row => row.findComponent(FrTooltip).props('text'))).toEqual(['Sow Apr 3, plant May 15', 'Sow in place May 15']);
    });

    it('heads the months, and names the lines', () => {
        const { wrapper } = mountTimeline();

        expect(wrapper.findAll('.timeline-month').map(month => month.text())).toEqual(['Apr', 'May']);
        expect(wrapper.findAll('.timeline-line-label').map(label => label.text())).toEqual(['Today', 'Last frost', 'Planting day']);
        expect(wrapper.findAll('.timeline-line')).toHaveLength(3);
    });

    it.each(['.timeline-name button', '.timeline-bar'])("opens a planting's details, once, from its %s", async part => {
        const { wrapper, $router } = mountTimeline();

        await wrapper.find(part).trigger('click');

        expect($router.push).toHaveBeenCalledExactlyOnceWith({ name: 'PlantingDetailsPage', params: { plantingId: 'planting-1' } });
    });

    it('says so when the plan has no plantings', () => {
        const { wrapper } = mountTimeline([]);

        expect(wrapper.text()).toBe('No plantings in the plan.');
    });
});

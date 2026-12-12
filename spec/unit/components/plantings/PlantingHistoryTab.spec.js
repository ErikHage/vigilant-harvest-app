import { FrChip } from '@feral-auth/vue-components';
import { mountWithPlugins } from '../../../helpers/mount';
import { aPlanting } from '../../../helpers/plantings';
import PlantingHistoryTab from '@/components/plantings/PlantingHistoryTab.vue';

function mountTab(history = aPlanting().statusHistory) {
    return mountWithPlugins(PlantingHistoryTab, { props: { history } });
}

// Each card's date, status chip (if any) and comment
function cards(wrapper) {
    return wrapper.findAll('.fr-card').map(card => [
        card.find('.fr-text').text(),
        card.find('.fr-chip').exists() ? card.find('.fr-chip').text() : null,
        card.find('.multiline').exists() ? card.find('.multiline').text() : null,
    ]);
}

describe('PlantingHistoryTab', () => {
    it('shows a card per entry, in the order given, with its date, status and comment', () => {
        const wrapper = mountTab();

        expect(cards(wrapper)).toEqual([
            [new Date('2026-05-18T13:30:00Z').toLocaleDateString(), 'PLANTED', 'Into the north bed'],
            [new Date('2026-03-01T18:00:00Z').toLocaleDateString(), 'CREATED', null],
            [new Date('2026-04-20T12:00:00Z').toLocaleDateString(), 'STARTED', 'Heat mat'],
            [new Date('2026-06-01T22:00:00Z').toLocaleDateString(), null, 'First beans\nin a week'],
        ]);
    });

    // As the service files them, in JSON (backlog B34)
    it('summarises a creation and an update', () => {
        const wrapper = mountTab([
            { plantingHistoryId: 'h-1', plantingStatus: 'CREATED', comment: '{"plantingId":"p-1","name":"Early beans"}', dateCreated: '2026-03-01T18:00:00Z' },
            { plantingHistoryId: 'h-2', plantingStatus: 'CREATED', comment: 'Updated: {"name":"Late beans","numberSown":12}', dateCreated: '2026-03-02T18:00:00Z' },
        ]);

        expect(cards(wrapper).map(([, , comment]) => comment)).toEqual([
            'Created as "Early beans"',
            'Updated: name "Late beans", number sown 12',
        ]);
    });

    it('colours each status chip', () => {
        const wrapper = mountTab();

        expect(wrapper.findAllComponents(FrChip).map(chip => chip.props('color'))).toEqual(['success', 'info', 'teal']);
    });

    it('shows nothing with no history', () => {
        expect(mountTab([]).findAll('.fr-card')).toHaveLength(0);
    });
});

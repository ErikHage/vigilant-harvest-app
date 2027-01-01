import { flushPromises } from '@vue/test-utils';
import { FrCard } from '@feral-auth/vue-components';
import HarvestStatsCard from '@/components/harvests/HarvestStatsCard.vue';
import { useCommonStore, useHarvestsStore } from '@/store';
import { loadErrorsShown } from '../../../../../helpers/load-errors';
import { onADesktop, onAPhone } from '../../../../../helpers/display';
import {
    describeStatsTab, harvestStatsOf, mountStatsPage, showTab, statsTab, tabCards, tabSelect,
} from '../../../../../helpers/stats-pages';

const typeIds = { unspecified: 1, pounds: 2, count: 3 };

// A planting stats row, one per planting and harvest type. The service joins
// the plot, so a planting with no plot has no stats at all
function aPlantingRow(plantingId, plantingName, plotName, plantName, harvestType, totalQuantity) {
    return { plantingId, plantingName, plotName, plantId: `plant-of-${plantingId}`, plantName, harvestTypeId: typeIds[harvestType], harvestType, totalQuantity };
}

// A plant stats row, one per plant and harvest type, with no planting or plot
function aPlantRow(plantId, plantName, harvestType, totalQuantity) {
    return { plantId, plantName, harvestTypeId: typeIds[harvestType], harvestType, totalQuantity };
}

const plantingRows = [
    aPlantingRow('planting-2', 'Sungold', 'South bed', 'Sungold tomato', 'unspecified', 25),
    aPlantingRow('planting-1', 'Early beans', 'North bed', 'Provider bush bean', 'pounds', 5),
    aPlantingRow('planting-1', 'Early beans', 'North bed', 'Provider bush bean', 'count', 12),
];

const plantRows = [
    aPlantRow('plant-2', 'Sungold tomato', 'unspecified', 25),
    aPlantRow('plant-1', 'Provider bush bean', 'pounds', 5),
    aPlantRow('plant-1', 'Provider bush bean', 'count', 12),
    aPlantRow('plant-3', 'Amish paste tomato', 'pounds', 9),
];

describeStatsTab({
    tab: 'plants',
    statsType: 'Plant',
    label: 'Select Plant to View',
    rows: plantRows,
    options: ['Amish paste tomato', 'Provider bush bean', 'Sungold tomato'],
    chosen: { index: 1, types: ['count', 'pounds'] },
});

describeStatsTab({
    tab: 'plantings',
    statsType: 'Planting',
    label: 'Select Planting to View',
    rows: plantingRows,
    options: ['Early beans | North bed | Provider bush bean', 'Sungold | South bed | Sungold tomato'],
    chosen: { index: 0, types: ['count', 'pounds'] },
});

const bothLoaded = { Plant: harvestStatsOf(plantRows), Planting: harvestStatsOf(plantingRows) };

describe('HarvestStatsPage', () => {
    it("asks for the year's plant and planting stats", async () => {
        const { wrapper, pinia } = await mountStatsPage();
        const store = useHarvestsStore(pinia);

        expect(store.fetchHarvestStats).toHaveBeenCalledWith(2026, 'Plant');
        expect(store.fetchHarvestStats).toHaveBeenCalledWith(2026, 'Planting');
        expect(store.fetchHarvestStats).toHaveBeenCalledTimes(2);
        expect(wrapper.find('h1').text()).toBe('Harvest Stats');
    });

    it("shows the year's totals above the tabs", async () => {
        const { wrapper } = await mountStatsPage({ harvestStats: bothLoaded });

        expect(wrapper.findComponent(HarvestStatsCard).props('harvestStats')).toEqual(bothLoaded.Plant);
        expect(wrapper.findComponent(HarvestStatsCard).element.closest('[role="tabpanel"]')).toBeNull();
    });

    // The totals are the same whichever type brings them
    it.each(['Plant', 'Planting'])('shows the totals once only the %s stats have loaded', async statsType => {
        const harvestStats = { Plant: null, Planting: null, [statsType]: bothLoaded[statsType] };
        const { wrapper } = await mountStatsPage({ harvestStats });

        expect(wrapper.findComponent(HarvestStatsCard).props('harvestStats')).toEqual(bothLoaded[statsType]);
    });

    // It showed the totals card, empty, with --- for its dates (B29)
    // The planting's or plant's card sits inside the tabs' card: on a phone,
    // its inset narrows too
    it('insets the tabs as a card does, and less on a phone', async () => {
        const tabsInset = wrapper => wrapper.findAllComponents(FrCard)
            .find(card => card.classes('tabs-card')).props('padding');
        const { wrapper } = await mountStatsPage({ harvestStats: bothLoaded });
        expect(tabsInset(wrapper)).toBe('medium');

        onAPhone();
        try {
            const { wrapper: onPhone } = await mountStatsPage({ harvestStats: bothLoaded });
            expect(tabsInset(onPhone)).toBe('x-small');
        } finally {
            onADesktop();
        }
    });

    it('shows no totals before the stats load', async () => {
        const { wrapper } = await mountStatsPage();

        expect(wrapper.findComponent(HarvestStatsCard).exists()).toBe(false);
    });

    it('opens on the plants tab, then the plantings tab', async () => {
        const { wrapper } = await mountStatsPage({ harvestStats: bothLoaded });

        expect(wrapper.findAll('[role="tab"]').map(tab => tab.text())).toEqual(['Plants', 'Plantings']);
        expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe('Plants');
        expect(statsTab(wrapper, 'plants').isVisible()).toBe(true);
    });

    it('keeps the select in each tab', async () => {
        const { wrapper } = await mountStatsPage({ harvestStats: bothLoaded });

        expect(tabSelect(wrapper, 'plants').element.closest('[role="tabpanel"]')).not.toBeNull();
        expect(tabSelect(wrapper, 'plantings').element.closest('[role="tabpanel"]')).not.toBeNull();
    });

    it("keeps each tab's choice while the other is shown", async () => {
        const { wrapper } = await mountStatsPage({ harvestStats: bothLoaded });
        await tabSelect(wrapper, 'plants').setValue('plant-1');

        await showTab(wrapper, 'plantings');
        expect(tabCards(wrapper, 'plantings')).toEqual([]);
        await tabSelect(wrapper, 'plantings').setValue('planting-2');
        await showTab(wrapper, 'plants');

        expect(tabSelect(wrapper, 'plants').props('modelValue')).toBe('plant-1');
        expect(tabCards(wrapper, 'plants')).toEqual([['count', 'pounds']]);
        expect(tabSelect(wrapper, 'plantings').props('modelValue')).toBe('planting-2');
    });

    // Nothing on the page changes the year yet, but the store's can (#26)
    describe('when the year changes', () => {
        it("asks for the new year's plant and planting stats", async () => {
            const { pinia } = await mountStatsPage({ harvestStats: bothLoaded });
            const store = useHarvestsStore(pinia);
            store.fetchHarvestStats.mockClear();

            useCommonStore(pinia).plantingYear = 2025;
            await flushPromises();

            expect(store.fetchHarvestStats.mock.calls).toEqual([[2025, 'Plant'], [2025, 'Planting']]);
        });

        // The stats stay loaded here, so a choice kept would still show its card
        it("clears both tabs' choices", async () => {
            const { wrapper, pinia } = await mountStatsPage({ harvestStats: bothLoaded });
            await tabSelect(wrapper, 'plants').setValue('plant-1');
            await tabSelect(wrapper, 'plantings').setValue('planting-2');

            useCommonStore(pinia).plantingYear = 2025;
            await flushPromises();

            for (const tab of ['plants', 'plantings']) {
                expect(tabSelect(wrapper, tab).props('modelValue')).toBeNull();
                expect(tabCards(wrapper, tab)).toEqual([]);
            }
        });
    });

    // As the store leaves it when one of the two fetches fails
    it('still offers the plantings when the plant stats fail to load', async () => {
        const { wrapper } = await mountStatsPage({
            harvestStats: { Plant: null, Planting: bothLoaded.Planting },
            state: { harvestStatsLoadErrors: { Plant: 'error fetching harvest stats', Planting: null } },
        });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching harvest stats']);
        expect(wrapper.findComponent(HarvestStatsCard).exists()).toBe(true);
        expect(tabSelect(wrapper, 'plants').props('options')).toEqual([]);
        expect(tabSelect(wrapper, 'plantings').props('options')).toHaveLength(2);
    });

    // Each type's load fails on its own, and says so
    it("shows each type's load error", async () => {
        const { wrapper } = await mountStatsPage({
            state: { harvestStatsLoadErrors: { Plant: 'error fetching harvest stats', Planting: 'error fetching harvest stats' } },
        });

        expect(loadErrorsShown(wrapper)).toEqual(['error fetching harvest stats', 'error fetching harvest stats']);
    });
});

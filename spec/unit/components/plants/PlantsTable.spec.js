import { mountWithPlugins } from '../../../helpers/mount';
import { FrIconBtn } from '@feral-auth/vue-components';
import { buttonLabelled } from '../../../helpers/fields';
import { tableRows } from '../../../helpers/tables';
import PlantsTable from '@/components/plants/PlantsTable.vue';

const plants = () => [
    {
        plantId: 'plant-1', friendlyName: 'Provider bush bean', category: 'Legumes', subcategory: 'Beans',
        harvesting: { defaultHarvestType: 'weight (lb)' },
    },
    {
        plantId: 'plant-2', friendlyName: 'Cherokee Purple', category: 'Nightshades', subcategory: 'Tomatoes',
        harvesting: { defaultHarvestType: 'bunch' },
    },
    {
        plantId: 'plant-3', friendlyName: 'Asparagus', category: 'Perennials', subcategory: 'Stalks',
        harvesting: { defaultHarvestType: 'count' },
    },
];

function mountTable(props) {
    return mountWithPlugins(PlantsTable, {
        props: { plants: plants(), onViewClicked: vi.fn(), onEditClicked: vi.fn(), ...props },
    });
}

const names = wrapper => tableRows(wrapper).map(([name]) => name);

// Each header's sort button: its icon and its colour
function sortIcons(wrapper) {
    return wrapper.find('thead').findAllComponents(FrIconBtn).map(button => [button.props('icon'), button.props('color')]);
}

async function clickSort(wrapper, column) {
    const label = { name: 'Name', category: 'Category', subcategory: 'Subcategory', 'harvest type': 'Default Harvest Type' }[column];
    await buttonLabelled(wrapper, `Sort by ${label}`).trigger('click');
}

describe('PlantsTable', () => {
    it('lists each plant with its category, subcategory and default harvest type, sorted by name', () => {
        const wrapper = mountTable();

        expect(wrapper.findAll('thead th').map(th => th.text().trim()))
            .toEqual(['Name', 'Category', 'Subcategory', 'Default Harvest Type', '']);
        expect(tableRows(wrapper)).toEqual([
            ['Asparagus', 'Perennials', 'Stalks', 'count', ''],
            ['Cherokee Purple', 'Nightshades', 'Tomatoes', 'bunch', ''],
            ['Provider bush bean', 'Legumes', 'Beans', 'weight (lb)', ''],
        ]);
    });

    it('marks the name column as sorted ascending', () => {
        const wrapper = mountTable();

        expect(sortIcons(wrapper)).toEqual([
            ['mdi-sort-ascending', 'primary'],
            ['mdi-sort', 'neutral'],
            ['mdi-sort', 'neutral'],
            ['mdi-sort', 'neutral'],
        ]);
    });

    it('reverses the sort when its column is clicked again', async () => {
        const wrapper = mountTable();

        await clickSort(wrapper, 'name');

        expect(names(wrapper)).toEqual(['Provider bush bean', 'Cherokee Purple', 'Asparagus']);
        expect(sortIcons(wrapper)[0]).toEqual(['mdi-sort-descending', 'primary']);

        await clickSort(wrapper, 'name');

        expect(names(wrapper)).toEqual(['Asparagus', 'Cherokee Purple', 'Provider bush bean']);
    });

    it.each([
        ['category', ['Provider bush bean', 'Cherokee Purple', 'Asparagus']],
        ['subcategory', ['Provider bush bean', 'Asparagus', 'Cherokee Purple']],
        ['harvest type', ['Cherokee Purple', 'Asparagus', 'Provider bush bean']],
    ])('sorts by %s when its column is clicked', async (column, expected) => {
        const wrapper = mountTable();

        await clickSort(wrapper, column);

        expect(names(wrapper)).toEqual(expected);
        expect(sortIcons(wrapper)[{ category: 1, subcategory: 2, 'harvest type': 3 }[column]])
            .toEqual(['mdi-sort-ascending', 'primary']);
        expect(sortIcons(wrapper)[0]).toEqual(['mdi-sort', 'neutral']);
    });

    it.each([
        ['category', 1],
        ['subcategory', 2],
    ])('sorts by %s descending on a second click, keeping equal ones in order', async (column, index) => {
        const wrapper = mountTable({
            plants: [
                { plantId: 'a', friendlyName: 'Provider bush bean', category: 'Legumes', subcategory: 'Beans' },
                { plantId: 'b', friendlyName: 'Asparagus', category: 'Perennials', subcategory: 'Stalks' },
                { plantId: 'c', friendlyName: 'Rhubarb', category: 'Perennials', subcategory: 'Stalks' },
            ],
        });

        await clickSort(wrapper, column);
        await clickSort(wrapper, column);

        expect(names(wrapper)).toEqual(['Asparagus', 'Rhubarb', 'Provider bush bean']);
        expect(sortIcons(wrapper)[index]).toEqual(['mdi-sort-descending', 'primary']);
    });

    // As utils/sorting does (backlog B21)
    it('sorts ignoring case', () => {
        const wrapper = mountTable({
            plants: [
                { plantId: 'a', friendlyName: 'zucchini' },
                { plantId: 'b', friendlyName: 'Zinnia' },
                { plantId: 'c', friendlyName: 'arugula' },
            ],
        });

        expect(names(wrapper)).toEqual(['arugula', 'Zinnia', 'zucchini']);
    });

    // It sorts a copy, though with no filter that's the plants store's list
    // (backlog B21)
    it('leaves the array it was given as it was', () => {
        const given = plants();

        mountTable({ plants: given });

        expect(given).toEqual(plants());
    });

    it.each([
        ['a name', 'cherokee', ['Cherokee Purple']],
        ['a category', 'LEGUMES', ['Provider bush bean']],
        ['a subcategory', 'stalk', ['Asparagus']],
    ])('filters by %s, ignoring case', (_, filter, expected) => {
        const wrapper = mountTable({ filter });

        expect(names(wrapper)).toEqual(expected);
    });

    // Each field on its own: the end of the name and the start of the
    // category don't match together (backlog B21)
    it("doesn't match a filter that spans the name and the category", () => {
        const wrapper = mountTable({ filter: 'beanleg' });

        expect(names(wrapper)).toEqual([]);
    });

    it('matches a plant with no category or subcategory by its name', () => {
        const wrapper = mountTable({ plants: [{ plantId: 'x', friendlyName: 'Mystery seed' }], filter: 'mystery' });

        expect(names(wrapper)).toEqual(['Mystery seed']);
    });

    it('counts the plants shown, of all of them', () => {
        expect(mountTable().text()).toContain('3 of 3 plants');
        expect(mountTable({ filter: 'bean' }).text()).toContain('1 of 3 plants');
    });

    it("calls onViewClicked and onEditClicked with the row's plant", async () => {
        const wrapper = mountTable();
        const firstRow = wrapper.findAll('tbody tr')[0];

        await buttonLabelled(firstRow, `Open ${firstRow.find('td').text()}`).trigger('click');
        await buttonLabelled(firstRow, `Edit ${firstRow.find('td').text()}`).trigger('click');

        expect(wrapper.props('onViewClicked')).toHaveBeenCalledWith(expect.objectContaining({ plantId: 'plant-3' }));
        expect(wrapper.props('onEditClicked')).toHaveBeenCalledWith(expect.objectContaining({ plantId: 'plant-3' }));
    });
});

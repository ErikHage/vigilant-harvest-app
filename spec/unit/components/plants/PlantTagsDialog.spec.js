import { flushPromises } from '@vue/test-utils';
import { FrDialog, FrIconBtn } from '@feral-auth/vue-components';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled } from '../../../helpers/fields';
import { dialogTitled, findDialog } from '../../../helpers/dialogs';
import PlantTagsDialog from '@/components/plants/PlantTagsDialog.vue';

function mountDialog(props) {
    return mountWithPlugins(PlantTagsDialog, {
        props: { onSubmit: vi.fn(), tags: ['Cold Tolerant'], ...props },
        attachTo: document.body,
    });
}

async function open(wrapper) {
    await buttonLabelled(wrapper, 'Edit Tags').trigger('click');
    await flushPromises();
    return dialogTitled('Plant Tags');
}

// Each chip's tag, and whether it's selected
function chips(dialog) {
    return dialog.findAll('.fr-chip').map(chip => [chip.text(), chip.attributes('aria-pressed') === 'true']);
}

async function toggle(dialog, tag) {
    await buttonLabelled(dialog, tag).trigger('click');
    await flushPromises();
}

describe('PlantTagsDialog', () => {
    it('opens from a pencil button', async () => {
        const wrapper = mountDialog();
        expect(wrapper.findComponent(FrIconBtn).props('icon')).toBe('mdi-pencil');
        expect(findDialog('Plant Tags')).toBeUndefined();

        await open(wrapper);

        expect(findDialog('Plant Tags')).toBeDefined();
        expect(wrapper.findComponent(FrDialog).props('subtitle')).toBe('select plant tags');
    });

    it("offers the four tags, with the plant's selected", async () => {
        const wrapper = mountDialog();

        const dialog = await open(wrapper);

        expect(chips(dialog)).toEqual([
            ['Container Friendly', false],
            ['Cold Tolerant', true],
            ['Determinate', false],
            ['Indeterminate', false],
        ]);
    });

    it('submits the tags as toggled, and closes', async () => {
        const wrapper = mountDialog();
        const dialog = await open(wrapper);

        await toggle(dialog, 'Cold Tolerant');
        await toggle(dialog, 'Determinate');
        await buttonLabelled(dialog, 'Confirm').trigger('click');
        await flushPromises();

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(['Determinate']);
        expect(findDialog('Plant Tags')).toBeUndefined();
    });

    it("offers the plant's own tags after the common ones, selected", async () => {
        const wrapper = mountDialog({ tags: ['Heirloom', 'Cold Tolerant'] });
        const dialog = await open(wrapper);

        expect(chips(dialog)).toEqual([
            ['Container Friendly', false],
            ['Cold Tolerant', true],
            ['Determinate', false],
            ['Indeterminate', false],
            ['Heirloom', true],
        ]);
    });

    it("keeps the plant's own tags when nothing is toggled", async () => {
        const wrapper = mountDialog({ tags: ['Heirloom', 'Cold Tolerant'] });
        const dialog = await open(wrapper);

        await buttonLabelled(dialog, 'Confirm').trigger('click');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(['Heirloom', 'Cold Tolerant']);
    });

    // Vuetify's chip group drops a value with no chip once any chip is toggled,
    // so a tag of the plant's own was lost until it had one (backlog A18)
    it("keeps the plant's own tags when a chip is toggled", async () => {
        const wrapper = mountDialog({ tags: ['Heirloom', 'Cold Tolerant'] });
        const dialog = await open(wrapper);

        await toggle(dialog, 'Determinate');
        await buttonLabelled(dialog, 'Confirm').trigger('click');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(['Heirloom', 'Cold Tolerant', 'Determinate']);
    });

    it("drops one of the plant's own tags when its chip is toggled off", async () => {
        const wrapper = mountDialog({ tags: ['Heirloom', 'Cold Tolerant'] });
        const dialog = await open(wrapper);

        await toggle(dialog, 'Heirloom');
        await buttonLabelled(dialog, 'Confirm').trigger('click');

        expect(wrapper.props('onSubmit')).toHaveBeenCalledWith(['Cold Tolerant']);
    });

    it('closes on Cancel without submitting', async () => {
        const wrapper = mountDialog();
        const dialog = await open(wrapper);

        await buttonLabelled(dialog, 'Cancel').trigger('click');
        await flushPromises();

        expect(wrapper.props('onSubmit')).not.toHaveBeenCalled();
        expect(findDialog('Plant Tags')).toBeUndefined();
    });

    // Back to the plant's tags (backlog A13)
    it('forgets a cancelled choice the next time it opens', async () => {
        const wrapper = mountDialog();
        let dialog = await open(wrapper);
        await toggle(dialog, 'Determinate');
        await buttonLabelled(dialog, 'Cancel').trigger('click');
        await flushPromises();

        dialog = await open(wrapper);

        expect(chips(dialog).find(([tag]) => tag === 'Determinate')).toEqual(['Determinate', false]);
    });

    it("follows new tags from its parent", async () => {
        const wrapper = mountDialog();

        await wrapper.setProps({ tags: ['Indeterminate'] });
        const dialog = await open(wrapper);

        expect(chips(dialog).filter(([, selected]) => selected).map(([tag]) => tag)).toEqual(['Indeterminate']);
    });

    it('selects nothing when given no tags', async () => {
        const wrapper = mountWithPlugins(PlantTagsDialog, { props: { onSubmit: vi.fn() }, attachTo: document.body });

        const dialog = await open(wrapper);

        expect(chips(dialog).some(([, selected]) => selected)).toBe(false);
    });
});

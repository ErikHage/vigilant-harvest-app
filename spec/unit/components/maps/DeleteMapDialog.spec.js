import { flushPromises } from '@vue/test-utils';
import DeleteMapDialog from '@/components/maps/DeleteMapDialog.vue';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled } from '../../../helpers/fields';
import { dialogTitled } from '../../../helpers/dialogs';
import { aSaveInFlight, isOpen, openAction, press } from '../../../helpers/action-dialogs';
import { apiError, httpError, serviceErrorBody } from '../../../helpers/http-errors';
import { aMapWithPlots, aPlacedPlot } from '../../../helpers/maps';

function mountDialog({ plots = [aPlacedPlot()], onSubmit = vi.fn().mockResolvedValue(undefined) } = {}) {
    const wrapper = mountWithPlugins(DeleteMapDialog, {
        props: { map: aMapWithPlots({}, plots), onSubmit },
        attachTo: document.body,
    });
    return { wrapper, onSubmit };
}

const open = wrapper => openAction(wrapper, 'Delete', 'Delete Map');

describe('DeleteMapDialog', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('names the map, and says it cannot be undone', async () => {
        const { wrapper } = mountDialog();

        const dialog = await open(wrapper);

        expect(dialog.find('.delete-map-question').text()).toBe('Delete the map "Back garden"?');
        expect(dialog.text()).toContain("This can't be undone.");
    });

    it.each([
        [0, 'It has no plots on it.'],
        [1, 'Its plot is kept, free to place on another map.'],
        [3, 'Its 3 plots are kept, free to place on another map.'],
    ])('with %i plots on the map, says what becomes of them', async (count, words) => {
        const plots = Array.from({ length: count }, (_, i) => aPlacedPlot({ plotId: `plot-${i}` }));
        const { wrapper } = mountDialog({ plots });

        const dialog = await open(wrapper);

        expect(dialog.find('.delete-map-plots').text()).toBe(words);
    });

    it('deletes on Delete, and closes', async () => {
        const { wrapper, onSubmit } = mountDialog();
        const dialog = await open(wrapper);

        await press(dialog, 'Delete');

        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(isOpen()).toBe(false);
    });

    it('deletes nothing on Cancel', async () => {
        const { wrapper, onSubmit } = mountDialog();
        const dialog = await open(wrapper);

        await press(dialog, 'Cancel');

        expect(onSubmit).not.toHaveBeenCalled();
        expect(isOpen()).toBe(false);
    });

    it("stays open, giving the service's reason, when the delete is refused", async () => {
        const { wrapper } = mountDialog({
            onSubmit: vi.fn().mockRejectedValue(apiError(409, serviceErrorBody(409, 'The map is in use'))),
        });
        const dialog = await open(wrapper);

        await press(dialog, 'Delete');

        expect(isOpen()).toBe(true);
        expect(dialogTitled('Delete Map').find('.fr-alert').text()).toBe('The map is in use');
    });

    it('says nothing was deleted when the delete fails otherwise', async () => {
        const { wrapper } = mountDialog({ onSubmit: vi.fn().mockRejectedValue(httpError(500)) });
        const dialog = await open(wrapper);

        await press(dialog, 'Delete');

        expect(dialogTitled('Delete Map').find('.fr-alert').text()).toBe("Couldn't delete. Try again.");
    });

    it('shows Delete loading while the delete is in flight', async () => {
        const { wrapper } = mountDialog({ onSubmit: aSaveInFlight() });
        const dialog = await open(wrapper);

        await buttonLabelled(dialog, 'Delete').trigger('click');
        await flushPromises();

        expect(buttonLabelled(dialogTitled('Delete Map'), 'Delete').classes()).toContain('v-btn--loading');
    });
});

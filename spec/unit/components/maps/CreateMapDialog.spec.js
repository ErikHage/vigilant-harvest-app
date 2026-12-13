import { flushPromises } from '@vue/test-utils';
import CreateMapDialog from '@/components/maps/CreateMapDialog.vue';
import { mountWithPlugins } from '../../../helpers/mount';
import { buttonLabelled, fieldLabelled, typeInto } from '../../../helpers/fields';
import { dialogTitled } from '../../../helpers/dialogs';
import { aSaveInFlight, isOpen, openAction, press } from '../../../helpers/action-dialogs';
import { apiError, httpError, serviceErrorBody } from '../../../helpers/http-errors';

function mountDialog(onSubmit = vi.fn().mockResolvedValue(undefined)) {
    const wrapper = mountWithPlugins(CreateMapDialog, { props: { onSubmit }, attachTo: document.body });
    return { wrapper, onSubmit };
}

const open = wrapper => openAction(wrapper, 'Create Map', 'Create Map');
const createButton = dialog => buttonLabelled(dialog, 'Create');

async function fillIn(dialog, { name = 'Side yard', description = 'Along the fence', length = '150', width = '36' } = {}) {
    await typeInto(dialog, 'Name', name);
    await typeInto(dialog, 'Description', description);
    await typeInto(dialog, 'Length (inches)', length);
    await typeInto(dialog, 'Width (inches)', width);
}

describe('CreateMapDialog', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('opens from Create Map, empty, with Create withheld', async () => {
        const { wrapper } = mountDialog();

        const dialog = await open(wrapper);

        expect(fieldLabelled(dialog, 'Name').find('input').element.value).toBe('');
        expect(createButton(dialog).attributes('disabled')).toBeDefined();
    });

    it('offers Create once a name and both sizes are given', async () => {
        const { wrapper } = mountDialog();
        const dialog = await open(wrapper);

        await fillIn(dialog, { description: '' });

        expect(createButton(dialog).attributes('disabled')).toBeUndefined();
    });

    it.each([
        ['no name', { name: '   ' }],
        ['a length of 0', { length: '0' }],
        ['a width in part inches', { width: '1.5' }],
        ['no width', { width: '' }],
    ])('withholds Create with %s', async (_, values) => {
        const { wrapper } = mountDialog();
        const dialog = await open(wrapper);

        await fillIn(dialog, values);

        expect(createButton(dialog).attributes('disabled')).toBeDefined();
    });

    it('shows each size in feet and inches, and which way it runs, as it is typed', async () => {
        const { wrapper } = mountDialog();
        const dialog = await open(wrapper);

        await fillIn(dialog);

        // Vuetify's class: an Fr* field's hint has no fr-* class
        expect(fieldLabelled(dialog, 'Length (inches)').find('.v-messages').text()).toBe(`12' 6", west to east`);
        expect(fieldLabelled(dialog, 'Width (inches)').find('.v-messages').text()).toBe("3', north to south");
    });

    it('saves the map as numbers, closes, and opens empty again', async () => {
        const { wrapper, onSubmit } = mountDialog();
        const dialog = await open(wrapper);
        await fillIn(dialog);

        await press(dialog, 'Create');

        expect(onSubmit).toHaveBeenCalledWith({
            name: 'Side yard', description: 'Along the fence', lengthInInches: 150, widthInInches: 36,
        });
        expect(isOpen()).toBe(false);
        const again = await open(wrapper);
        expect(fieldLabelled(again, 'Name').find('input').element.value).toBe('');
    });

    it('sends no description when none is given', async () => {
        const { wrapper, onSubmit } = mountDialog();
        const dialog = await open(wrapper);
        await fillIn(dialog, { description: '  ' });

        await press(dialog, 'Create');

        expect(onSubmit.mock.calls[0][0].description).toBeNull();
    });

    it("stays open, with what was entered, and gives the service's reason, when the save is refused", async () => {
        const onSubmit = vi.fn().mockRejectedValue(apiError(400, serviceErrorBody(400, 'A map called "Side yard" already exists')));
        const { wrapper } = mountDialog(onSubmit);
        const dialog = await open(wrapper);
        await fillIn(dialog);

        await press(dialog, 'Create');

        expect(isOpen()).toBe(true);
        const still = dialogTitled('Create Map');
        expect(still.find('.fr-alert').text()).toBe('A map called "Side yard" already exists');
        expect(fieldLabelled(still, 'Name').find('input').element.value).toBe('Side yard');
    });

    it('says nothing was saved when the save fails otherwise', async () => {
        const { wrapper } = mountDialog(vi.fn().mockRejectedValue(httpError(500)));
        const dialog = await open(wrapper);
        await fillIn(dialog);

        await press(dialog, 'Create');

        expect(dialogTitled('Create Map').find('.fr-alert').text()).toBe("Couldn't save. Try again.");
    });

    it('shows Create loading while the save is in flight', async () => {
        const { wrapper } = mountDialog(aSaveInFlight());
        const dialog = await open(wrapper);
        await fillIn(dialog);

        await createButton(dialog).trigger('click');
        await flushPromises();

        expect(createButton(dialogTitled('Create Map')).classes()).toContain('v-btn--loading');
    });

    it('forgets what was entered on Cancel', async () => {
        const { wrapper, onSubmit } = mountDialog();
        const dialog = await open(wrapper);
        await fillIn(dialog);

        await press(dialog, 'Cancel');

        expect(onSubmit).not.toHaveBeenCalled();
        const again = await open(wrapper);
        expect(fieldLabelled(again, 'Name').find('input').element.value).toBe('');
    });
});

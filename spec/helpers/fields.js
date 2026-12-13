import { DOMWrapper, flushPromises } from '@vue/test-utils';

// The field labelled `label`, found as a reader finds it: by the <label>
// whose `for` names its input. A v-text-field's label sits inside the field,
// and an Fr* field's above it. A required field's label ends in a *.
// Returns the field around the input, the library's fr-field, where Vuetify
// listens for @input
export function fieldLabelled(wrapper, label) {
    const input = wrapper.findAll('label[for]')
        .filter(each => each.text().replace(/\s*\*$/, '') === label)
        .map(each => wrapper.find(`[id="${each.attributes('for')}"]`))
        .find(each => each.exists());
    const field = input?.element.closest('.fr-field');

    if (!field) {
        throw new Error(`no field labelled "${label}"`);
    }
    return new DOMWrapper(field);
}

// The input inside the field labelled `label`
export function inputLabelled(wrapper, label) {
    return fieldLabelled(wrapper, label).find('input, textarea');
}

// The hint, or the error, under the field labelled `label`, as a reader finds
// it: the element its input's aria-describedby names, `<id>-messages`
export function hintOf(wrapper, label) {
    const describedBy = inputLabelled(wrapper, label).attributes('aria-describedby');
    const messages = describedBy ? document.getElementById(describedBy) : null;

    if (!messages) {
        throw new Error(`no hint under the field labelled "${label}"`);
    }
    return messages.textContent.trim();
}

// The button named `label`: by its text, or by its aria-label when it shows
// only an icon
export function buttonLabelled(wrapper, label) {
    const button = wrapper.findAll('button, a[role="button"], [role="button"]')
        .find(btn => btn.text() === label || btn.attributes('aria-label') === label);

    if (!button) {
        throw new Error(`no button labelled "${label}"`);
    }
    return button;
}

// Types `value` into the field labelled `label`, in the order a browser runs the listeners.
// Vuetify updates its model from a listener on the <input>, but puts a v-text-field's own
// @input on the field's root, where it hears the event bubble up. A real keystroke runs a
// microtask checkpoint between the two, so Vue has re-rendered by the time @input runs.
// setValue() dispatches from script, which runs both in one go, so @input would still see
// the old value
export async function typeInto(wrapper, label, value) {
    const input = inputLabelled(wrapper, label);

    input.element.value = value;
    input.element.dispatchEvent(new Event('input'));
    await flushPromises();
    fieldLabelled(wrapper, label).element.dispatchEvent(new Event('input'));
    await flushPromises();
}

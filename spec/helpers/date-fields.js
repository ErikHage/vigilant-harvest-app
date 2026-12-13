import { flushPromises } from '@vue/test-utils';

// An FrDateField, found by its id: the input's. Its calendar is
// `<id>-menu`, rendered into document.body, so a page with one must be
// mounted with `attachTo: document.body`, and each day in it is a button,
// `<id>-day-<YYYY-MM-DD>`, pressed when it is the field's day

// The day the field shows, as a person reads it: "Jul 4, 2026"
export function dayShown(wrapper, id) {
    return wrapper.find(`[id="${id}"]`).element.value;
}

// Opens the field's calendar, as a click on the field does
export async function openCalendar(wrapper, id) {
    await wrapper.find(`[id="${id}"]`).trigger('click');
    await flushPromises();
}

// The open calendar's button for `day`, YYYY-MM-DD
export function calendarDay(id, day) {
    const button = document.getElementById(`${id}-day-${day}`);

    if (!button) {
        throw new Error(`no day ${day} in the calendar of "${id}"`);
    }
    return button;
}

// Picks `day`, YYYY-MM-DD, from the field's calendar, as a person would
export async function pickDay(wrapper, id, day) {
    await openCalendar(wrapper, id);
    calendarDay(id, day).click();
    await flushPromises();
}

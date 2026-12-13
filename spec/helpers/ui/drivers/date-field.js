import { expectHidden, expectValue, expectVisible } from './assertions';
import { shownInDateField } from './days';

/**
 * Opens an FrDateField's calendar, `<field id>-menu`, with Enter on the
 * field, and returns it once it shows. See `pickDay` for why not a click.
 */
export async function openCalendar(page, field, what) {
    const calendar = page.locator(`[id="${await field.getAttribute('id')}-menu"]`);

    await field.focus();
    await field.press('Enter');
    await expectVisible(calendar, `${what}: the calendar`);
    return calendar;
}

/**
 * Picks `day`, `YYYY-MM-DD`, from an FrDateField's calendar: Enter on the
 * field opens it, `<field id>-menu`, on the month of the day it holds, and a
 * click on a day, `<field id>-day-<day>`, picks it and closes the calendar.
 * The field then shows the day.
 *
 * The calendar is opened from the keyboard, as a keyboard user does, not by
 * a click: with the browser's clock fixed, as the suite's tests fix it, a
 * click on the field doesn't open it. The library's playground shows the
 * same, with Playwright: a click opens it, and with the clock fixed doesn't.
 */
export async function pickDay(page, field, day, what) {
    const id = await field.getAttribute('id');
    const calendar = await openCalendar(page, field, what);

    await calendar.locator(`[id="${id}-day-${day}"]`).click();
    await expectHidden(calendar, `${what}: the calendar, once ${day} is picked`);
    await expectValue(field, shownInDateField(day), `${what}: the date field, once ${day} is picked`);
}

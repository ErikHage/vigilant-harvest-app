import { expectMessageShown, expectText, expectVisible } from './assertions';

/**
 * A message the app gives after an action ("planting updated successfully",
 * "Map name already in use"), found by its text. A string matches part of it,
 * a RegExp all of it.
 *
 * It's a toast, which Vuetify renders as a `status` in its overlay container,
 * outside main, so this looks across the whole page. A field's message is an
 * alert inside main, and a failed load an alert on the page; neither matches.
 * Toasts show one at a time, and the pointer resting on one keeps it there,
 * so a driver never leaves the pointer over the bottom of the window.
 */
export function messageSaying(page, message) {
    return page.getByRole('status').filter({ hasText: message });
}

/** The app gives `message` as a toast, after any given before it. */
export async function messageSays(page, message, what) {
    await expectMessageShown(messageSaying(page, message), what);
}

/**
 * Why a page has nothing to show: a load that failed, as `LoadErrors` shows it,
 * an FrAlert on the page that stays until a load succeeds. Found by its class:
 * FrTextField's message area is an `alert` too.
 */
export function loadErrorsSaying(page, message) {
    return page.getByRole('main').locator('.fr-alert', { hasText: message });
}

/** The page says a load failed, with `message`. */
export async function loadErrorSays(page, message, what) {
    await expectText(loadErrorsSaying(page, message), message, what);
}

/**
 * A save the service refused: the dialog stays open, with what was entered,
 * and says why, as does a toast. The dialog's fields each have an empty
 * `alert` for their messages, so the dialog's own is told by its text.
 */
export async function saveIsRejectedSaying(page, message, what) {
    const dialog = page.getByRole('dialog');

    await expectVisible(dialog, what);
    await expectVisible(dialog.getByRole('alert').filter({ hasText: message }), what);
    await messageSays(page, message, what);
}

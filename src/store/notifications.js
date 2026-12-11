import { useToast } from '@feral-auth/vue-components';

/**
 * What the app has to say about an action the user took ("error saving map",
 * "planting updated successfully"), shown as toasts, one after another, by
 * the frame's FrSnackbarQueue: FrAppShell's once signed on, the signed-out
 * frame's otherwise. A page that couldn't load says so on the page instead,
 * through its store's load error, since the toast goes and the empty page
 * stays.
 *
 * A toast showing when the frame changes (on sign-on or logout) goes with the
 * old frame, so a message about that change is given after it.
 */
export const appToast = useToast();

const messageTimeout = 3000;

/** `type` is success, error, warning or info. */
export function notify(type, text) {
    appToast.show(text, { color: type, timeout: messageTimeout });
}

/**
 * Logs what went wrong, then says so in a toast: the store's action results
 * that failed.
 */
export function notifyFailure(err, text) {
    console.error(err);
    notify('error', text);
}

/**
 * Logs a failed load, and returns its message, for the store's load error
 * field.
 */
export function loadFailure(err, text) {
    console.error(err);
    return text;
}

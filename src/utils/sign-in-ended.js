import { nextTick } from "vue";

import router from "@/router";
import { useAuthenticationStore } from "@/store";
import { notify } from "@/store/notifications";
import { views } from "@/utils/constants";
import { rememberDestination } from "@/utils/sign-on-destination";

let ending = null;

/**
 * vigilant-harvest-service refused the token: it expired, or feral ended the
 * sign-in and refused to refresh it, leaving none to send. Signs out, and
 * sends the visit to sign on, to come back to this page.
 *
 * Once only: a page's other calls, refused at the same time or just after,
 * find the sign-out begun or done.
 */
export function endSignIn() {
    const authenticationStore = useAuthenticationStore();
    if (ending !== null || !authenticationStore.isAuthenticated) {
        return ending ?? Promise.resolve();
    }

    ending = (async () => {
        try {
            rememberDestination(router.currentRoute.value.fullPath);
            await authenticationStore.logout();
            await router.push(views.login.path);
            // Once the signed-out frame has replaced FrAppShell, whose toasts go with it
            await nextTick();
            notify('warning', 'Your sign-in ended. Sign in again');
        } finally {
            ending = null;
        }
    })();
    return ending;
}

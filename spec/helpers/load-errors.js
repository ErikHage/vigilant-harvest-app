import { FrAlert } from '@feral-auth/vue-components';
import LoadErrors from '@/components/utils/LoadErrors.vue';

/** The load failures a page shows, by their text, in order. */
export function loadErrorsShown(wrapper) {
    return wrapper.findAllComponents(LoadErrors)
        .flatMap(loadErrors => loadErrors.findAllComponents(FrAlert).map(alert => alert.text()));
}

import { FrAlert } from '@feral-auth/vue-components';
import LoadErrors from '@/components/utils/LoadErrors.vue';
import { mountWithPlugins } from '../../../helpers/mount';

function mountLoadErrors(messages) {
    return mountWithPlugins(LoadErrors, { props: { messages } });
}

const alerts = wrapper => wrapper.findAllComponents(FrAlert);

describe('LoadErrors', () => {
    it('shows one danger alert for each load that failed, in order', () => {
        const wrapper = mountLoadErrors(['error fetching plants', null, 'error fetching plots']);

        expect(alerts(wrapper).map(alert => alert.text())).toEqual(['error fetching plants', 'error fetching plots']);
        expect(alerts(wrapper).map(alert => alert.props('color'))).toEqual(['danger', 'danger']);
    });

    it('shows nothing when no load failed', () => {
        const wrapper = mountLoadErrors([null, null]);

        expect(alerts(wrapper)).toHaveLength(0);
    });
});

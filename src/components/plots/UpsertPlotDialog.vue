<template>
  <!-- Open while show is: the page closes it, on a save or onCancel. The
       listener makes show the one source, so Cancel alone doesn't close it -->
  <fr-dialog
      :model-value="show"
      @update:model-value="() => {}"
      :title="isEditMode ? 'Edit Plot' : 'Add Plot'"
      size="small"
      persistent
      :confirm-text="isEditMode ? 'Update' : 'Create'"
      :confirm-disabled="!canSave"
      @cancel="handleOnCancel"
      @confirm="handleSavePlot"
  >
    <fr-alert v-if="saveError" color="danger" :text="saveError" class="mb-4"/>
    <!-- 1.x fields keep no room for a message, so the stack spaces them -->
    <fr-stack>
      <fr-text-field v-model="plotCopy.friendlyName" label="Name"/>
      <fr-text-field v-model.number="plotCopy.lengthInInches" type="number" label="Length (inches)"/>
      <fr-text-field v-model.number="plotCopy.widthInInches" type="number" label="Width (inches)"/>
      <fr-select v-model="plotCopy.plotType" :options="plotTypes" label="Plot Type"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrDialog, FrSelect, FrStack, FrTextField } from '@feral-auth/vue-components';
import { saveFailureMessage } from '@/utils/save-failures';
import { hasText, isWholeNumber } from '@/utils/form-rules';

export default {
  name: 'UpsertPlotDialog',

  components: { FrAlert, FrDialog, FrSelect, FrStack, FrTextField },

  props: {
    show: Boolean,
    plot: Object,
    onSubmit: Function,
    onCancel: Function,
  },

  data() {
    return {
      saveError: '',
      // no isActive: plots don't retire, and the service makes each new one
      // active
      plotCopy: {
        plotId: '',
        friendlyName: '',
        lengthInInches: 0,
        widthInInches: 0,
        plotType: null,
      },
      plotTypes: [
        'Bed',
        'Raised Bed',
        'Planter',
        'Tree',
      ],
    };
  },

  watch: {
    plot: {
      immediate: true,
      handler(newPlot) {
        if (newPlot !== null) {
          this.plotCopy = { ...newPlot };
        } else {
          this.resetForm();
        }
      },
    },
  },

  computed: {
    // what the service requires: a name, a type, and its sizes in whole
    // inches, at least 1 each
    canSave() {
      return hasText(this.plotCopy.friendlyName)
          && hasText(this.plotCopy.plotType)
          && isWholeNumber(this.plotCopy.lengthInInches, 1)
          && isWholeNumber(this.plotCopy.widthInInches, 1);
    },

    isEditMode() {
      return this.plot !== null;
    }
  },

  methods: {
    resetForm() {
      this.plotCopy = {
        plotId: '',
        friendlyName: '',
        lengthInInches: 0,
        widthInInches: 0,
        plotType: null,
      };
    },

    async handleSavePlot() {
      this.saveError = '';
      try {
        await this.onSubmit(this.plotCopy);
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.resetForm()
    },

    handleOnCancel() {
      this.saveError = '';
      this.resetForm();
      this.onCancel();
    },
  },
}
</script>
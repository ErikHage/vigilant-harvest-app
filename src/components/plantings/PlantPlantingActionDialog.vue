<template>
  <fr-dialog
      v-model="show"
      title="Plant Planting"
      persistent
      confirm-text="Confirm"
      :confirm-disabled="!canConfirm"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="success" @click="show = true">Plant</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-select
          v-model="form.plotId"
          :options="sortedPlots"
          option-label="friendlyName"
          option-value="plotId"
          label="Select Plot"
          clearable/>
      <fr-text-field v-model.number="form.numberTransplanted" type="number" label="Number Transplanted"/>
      <fr-field-group label="Date planted">
        <fr-inline align="center">
          <date-picker-dialog-activator
              :on-submit="setDateValue"
              title="Override Transplanted Date"
              :date="form.transplantDate"/>
          <fr-text variant="subtitle1">{{ formattedTransplantDate }}</fr-text>
        </fr-inline>
      </fr-field-group>
      <fr-textarea v-model="form.comment" label="Comment (optional)" rows="4"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrFieldGroup, FrInline, FrSelect, FrStack, FrText, FrTextarea, FrTextField } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';

import plantingUtils from '../../utils/plantings';
import sorting from "@/utils/sorting";

import DatePickerDialogActivator from "@/components/utils/DatePickerDialogActivator.vue";
import { toLocalDate } from '@/utils/dates';
import { isChosen } from '@/utils/form-rules';

const { plantingActions } = plantingUtils;

// planted today: the day it's opened, not the day the page was
const emptyForm = () => ({
  transplantDate: new Date(),
  numberTransplanted: 0,
  plotId: null,
  comment: null,
});

export default {
  name: "PlantPlantingActionDialog",

  components: {
    FrAlert,
    FrBtn,
    FrDialog,
    FrFieldGroup,
    FrInline,
    FrSelect,
    FrStack,
    FrText,
    FrTextarea,
    FrTextField,
    DatePickerDialogActivator
  },

  props: {
    planting: {
      type: Object,
    },
    plots: {
      type: Array,
      required: true,
    },
    onSubmit: {
      type: Function,
      required: true,
    },
  },

  data() {
    return {
      saveError: '',
      show: false,
      form: emptyForm(),
    };
  },

  computed: {
    // a plot: the garden lists only plantings that have one
    canConfirm() {
      return isChosen(this.form.plotId);
    },

    formattedTransplantDate() {
      return this.form.transplantDate.toDateString();
    },

    sortedPlots() {
      return [...this.plots].sort(sorting.sortByFriendlyName);
    }
  },

  methods: {
    getDataToSubmit() {
      return {
        transplantDate: toLocalDate(this.form.transplantDate),
        numberTransplanted: this.form.numberTransplanted,
        plotId: this.form.plotId,
        comment: this.form.comment,
      };
    },

    async handleSubmit() {
      this.saveError = '';
      try {
        await this.onSubmit(plantingActions.plant, this.getDataToSubmit());
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.show = false;
    },

    handleCancel() {
      this.saveError = '';
      this.show = false;
    },

    setDateValue(newDateValue) {
      this.form.transplantDate = newDateValue;
    },
  },

  watch: {
    // each open starts afresh, so a cancelled entry is gone
    show(open) {
      if (open) {
        this.form = emptyForm();
      }
    },
  },
}
</script>
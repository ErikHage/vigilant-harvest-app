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
      <fr-text-field v-model.number="form.numberTransplanted" type="number" min="1" label="Number Transplanted"/>
      <fr-date-field v-model="transplantDay" id="plant-transplant-date" label="Date planted"/>
      <fr-textarea v-model="form.comment" label="Comment (optional)" rows="4"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDateField, FrDialog, FrSelect, FrStack, FrTextarea, FrTextField } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';

import plantingUtils from '../../utils/plantings';
import sorting from "@/utils/sorting";

import { fromLocalDate, toLocalDate } from '@/utils/dates';
import { isChosen, isWholeNumber } from '@/utils/form-rules';

const { plantingActions } = plantingUtils;

// planted today: the day it's opened, not the day the page was. All that were
// sown, unless fewer are typed; a recorded 0 is no number
const emptyForm = planting => ({
  transplantDate: new Date(),
  numberTransplanted: planting?.numberSown || null,
  plotId: null,
  comment: null,
});

export default {
  name: "PlantPlantingActionDialog",

  components: {
    FrAlert,
    FrBtn,
    FrDateField,
    FrDialog,
    FrSelect,
    FrStack,
    FrTextarea,
    FrTextField,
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
      form: emptyForm(this.planting),
    };
  },

  computed: {
    // a plot: the garden lists only plantings that have one. And a number,
    // which a planting always has once it's planted
    canConfirm() {
      return isChosen(this.form.plotId) && isWholeNumber(this.form.numberTransplanted, 1);
    },

    // the field's day, which is the form's date
    transplantDay: {
      get() {
        return toLocalDate(this.form.transplantDate);
      },
      set(day) {
        if (day) {
          this.form.transplantDate = fromLocalDate(day);
        }
      },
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

  },

  watch: {
    // each open starts afresh, so a cancelled entry is gone
    show(open) {
      if (open) {
        this.form = emptyForm(this.planting);
      }
    },
  },
}
</script>
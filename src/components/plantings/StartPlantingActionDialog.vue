<template>
  <fr-dialog
      v-model="show"
      title="Start Planting"
      persistent
      confirm-text="Confirm"
      :confirm-disabled="!canConfirm"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="success" @click="show = true">Start</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-text-field v-model.number="form.numberSown" type="number" min="1" label="Number Sown"/>
      <fr-date-field v-model="sowDay" id="start-sow-date" label="Date sown"/>
      <fr-textarea v-model="form.comment" label="Comment (optional)" rows="4"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDateField, FrDialog, FrStack, FrTextarea, FrTextField } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';

import plantingUtils from '../../utils/plantings';

import { fromLocalDate, toLocalDate } from '@/utils/dates';
import { isWholeNumber } from '@/utils/form-rules';

const { plantingActions } = plantingUtils;

// sown today: the day it's opened, not the day the page was
const emptyForm = () => ({
  sowDate: new Date(),
  numberSown: null,
  comment: null,
});

export default {
  name: "StartPlantingActionDialog",

  components: {
    FrAlert,
    FrBtn,
    FrDateField,
    FrDialog,
    FrStack,
    FrTextarea,
    FrTextField,
  },

  props: {
    planting: {
      type: Object,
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
    // a planting always has a number once it's started
    canConfirm() {
      return isWholeNumber(this.form.numberSown, 1);
    },

    // the field's day, which is the form's date
    sowDay: {
      get() {
        return toLocalDate(this.form.sowDate);
      },
      set(day) {
        if (day) {
          this.form.sowDate = fromLocalDate(day);
        }
      },
    },
  },

  methods: {
    getDataToSubmit() {
      return {
        sowDate: toLocalDate(this.form.sowDate),
        numberSown: this.form.numberSown,
        comment: this.form.comment,
      };
    },

    async handleSubmit() {
      this.saveError = '';
      try {
        await this.onSubmit(plantingActions.start, this.getDataToSubmit());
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
        this.form = emptyForm();
      }
    },
  },
}
</script>

<style scoped>

</style>
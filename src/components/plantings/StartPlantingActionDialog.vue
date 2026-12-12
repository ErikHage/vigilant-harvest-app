<template>
  <fr-dialog
      v-model="show"
      title="Start Planting"
      persistent
      confirm-text="Confirm"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="success" @click="show = true">Start</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-text-field v-model.number="form.numberSown" type="number" label="Number Sown"/>
      <fr-field-group label="Date sown">
        <fr-inline align="center">
          <date-picker-dialog-activator
              :on-submit="setDateValue"
              title="Override Sow Date"
              :date="form.sowDate"/>
          <fr-text variant="subtitle1">{{ formattedSowDate }}</fr-text>
        </fr-inline>
      </fr-field-group>
      <fr-textarea v-model="form.comment" label="Comment (optional)" rows="4"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrFieldGroup, FrInline, FrStack, FrText, FrTextarea, FrTextField } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';

import plantingUtils from '../../utils/plantings';

import DatePickerDialogActivator from "@/components/utils/DatePickerDialogActivator.vue";
import { toLocalDate } from '@/utils/dates';

const { plantingActions } = plantingUtils;

// sown today: the day it's opened, not the day the page was
const emptyForm = () => ({
  sowDate: new Date(),
  numberSown: 0,
  comment: null,
});

export default {
  name: "StartPlantingActionDialog",

  components: {
    FrAlert,
    FrBtn,
    FrDialog,
    FrFieldGroup,
    FrInline,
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
    formattedSowDate() {
      return this.form.sowDate.toDateString();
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

    setDateValue(newDateValue) {
      this.form.sowDate = newDateValue;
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
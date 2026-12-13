<template>
  <fr-dialog
      v-model="show"
      title="Add Activity Schedule Item"
      size="medium"
      persistent
      confirm-text="Create"
      :confirm-disabled="isCreateDisabled"
      @confirm="handleSaveItem"
      @cancel="handleOnCancel">
    <template #activator>
      <fr-btn size="small" icon="mdi-plus" @click="show = true">Add Item</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-select
          v-model="form.activityType"
          :options="activityTypes"
          option-label="name"
          option-value="id"
          label="Activity Type"
          return-object
          @update:model-value="clearSubtype"/>
      <fr-select
          v-model="form.subType"
          :options="activitySubTypes"
          option-label="name"
          option-value="id"
          label="Subcategory"
          :disabled="form.activityType == null"
          return-object/>
      <fr-select
          v-model="form.frequency"
          :options="frequencies"
          label="Frequency"/>
      <fr-text-field
          v-model.number="form.interval"
          type="number"
          label="Interval"/>

      <fr-text variant="subtitle2">Start Date</fr-text>
      <month-day-select
          v-model="form.startDate"
          month-label="Month"
          day-label="Day"/>
      <fr-select
          v-model="form.startDateYearOffset"
          :options="yearOffsets"
          option-label="label"
          option-value="value"
          label="Year Offset"/>

      <fr-text variant="subtitle2">End Date</fr-text>
      <month-day-select
          v-model="form.endDate"
          month-label="Month"
          day-label="Day"/>
      <fr-select
          v-model="form.endDateYearOffset"
          :options="yearOffsets"
          option-label="label"
          option-value="value"
          label="Year Offset"/>

      <fr-textarea v-model="form.notes" label="Notes"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { saveFailureMessage } from '@/utils/save-failures';
import scheduling from '@/utils/scheduling';
import { FrAlert, FrBtn, FrDialog, FrSelect, FrStack, FrText, FrTextField, FrTextarea } from "@feral-auth/vue-components";
import MonthDaySelect from "@/components/utils/MonthDaySelect.vue";
import {RRule} from "rrule";
import { isWholeNumber } from '@/utils/form-rules';

export default {
  name: "AddScheduleItemDialog",

  components: {
    FrAlert, FrBtn, FrDialog, FrSelect, FrStack, FrText, FrTextField, FrTextarea,
    MonthDaySelect,
  },

  props: {
    activityTypes: {
      type: Array,
      required: true,
    },
    onSubmit: {
      type: Function,
      default: () => {
      },
    },
  },

  data() {
    return {
      show: false,
      saveError: '',
      form: {
        activityType: null,
        subType: null,
        frequency: null,
        interval: 1,
        startDate: null,
        startDateYearOffset: 0,
        endDate: null,
        endDateYearOffset: 0,
        notes: null,
      },
    }
  },

  computed: {
    frequencies() {
      return scheduling.iCal.frequencies;
    },

    yearOffsets() {
      return scheduling.yearOffset.items;
    },

    activitySubTypes() {
      if (this.form.activityType != null) {
        return this.form.activityType.subTypes;
      }
      return [];
    },

    // the service requires a type; the rule and the dates are the app's. A
    // subtype and notes are optional, as they are to the service
    isCreateDisabled() {
      return !this.form.activityType ||
          !this.form.frequency ||
          !isWholeNumber(this.form.interval, 1) ||
          !this.form.startDate ||
          !this.form.endDate;
    },
  },

  methods: {
    resetForm() {
      this.form = {
        activityType: null,
        subType: null,
        frequency: null,
        interval: 1,
        startDate: null,
        startDateYearOffset: 0,
        endDate: null,
        endDateYearOffset: 0,
        notes: null,
      };
    },

    clearSubtype() {
      this.form.subType = null;
    },

    async handleSaveItem() {
      this.saveError = '';
      try {
        await this.onSubmit({
          activityType: this.form.activityType.name,
          subType: this.form.subType?.name ?? null,
          recurrenceRule: this.toRecurrenceRuleString(this.form.frequency, this.form.interval),
          startDate: this.form.startDate,
          startDateYearOffset: this.form.startDateYearOffset,
          endDate: this.form.endDate,
          endDateYearOffset: this.form.endDateYearOffset,
          notes: this.form.notes,
        });
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.resetForm();
      this.show = false;
    },

    handleOnCancel() {
      this.saveError = '';
      this.resetForm();
      this.show = false;
    },

    toRecurrenceRuleString(frequency, interval) {
      return new RRule({
        freq: scheduling.iCal.labelToRRuleFrequency(frequency),
        interval: interval,
      }).toString();
    },
  },
}
</script>

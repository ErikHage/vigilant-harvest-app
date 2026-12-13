<template>
  <fr-dialog
      v-model="show"
      title="Edit Activity Schedule Item"
      size="medium"
      persistent
      confirm-text="Save"
      :confirm-disabled="isUpdateDisabled"
      @confirm="handleUpdateItem"
      @cancel="handleOnCancel">
    <template #activator>
      <fr-icon-btn icon="mdi-pencil" label="Edit item" @click="show = true"/>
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
import { RRule } from 'rrule';
import { FrAlert, FrDialog, FrIconBtn, FrSelect, FrStack, FrText, FrTextField, FrTextarea } from "@feral-auth/vue-components";
import MonthDaySelect from "@/components/utils/MonthDaySelect.vue";
import { isWholeNumber } from '@/utils/form-rules';

export default {
  name: "EditScheduleItemDialog",

  components: {
    FrAlert, FrDialog, FrIconBtn, FrSelect, FrStack, FrText, FrTextField, FrTextarea,
    MonthDaySelect,
  },

  props: {
    scheduleItem: {
      type: Object,
      required: true,
    },
    activityTypes: {
      type: Array,
      required: true,
    },
    onSubmit: {
      type: Function,
      default: () => {},
    },
  },

  data() {
    return {
      show: false,
      saveError: '',
      form: {
        entryId: null,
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

    activitySubTypes() {
      if (this.form.activityType != null) {
        return this.form.activityType.subTypes;
      }
      return [];
    },

    yearOffsets() {
      return scheduling.yearOffset.items;
    },

    // the service requires a type; the rule and the dates are the app's. A
    // subtype and notes are optional, as they are to the service
    isUpdateDisabled() {
      return !this.form.entryId ||
          !this.form.activityType ||
          !this.form.frequency ||
          !isWholeNumber(this.form.interval, 1) ||
          !this.form.startDate ||
          !this.form.endDate;
    },
  },

  methods: {
    resetForm(scheduleItem) {
      const rule = this.fromRecurrenceRule(scheduleItem.recurrenceRule);
      const activityType = this.activityTypes.find(t => t.name === scheduleItem.activityType) ?? null;
      this.form = {
        entryId: scheduleItem.entryId,
        activityType: activityType,
        subType: activityType?.subTypes?.find(s => s.name === scheduleItem.subType) ?? null,
        frequency: rule.frequency,
        interval: rule.interval,
        startDate: scheduleItem.startDate,
        startDateYearOffset: scheduleItem.startDateYearOffset,
        endDate: scheduleItem.endDate,
        endDateYearOffset: scheduleItem.endDateYearOffset,
        notes: scheduleItem.notes,
      };
    },

    clearSubtype() {
      this.form.subType = null;
    },

    async handleUpdateItem() {
      this.saveError = '';
      try {
        await this.onSubmit({
          entryId: this.form.entryId,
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
      this.show = false;
    },

    // back to the item, so the next open doesn't show a cancelled edit
    handleOnCancel() {
      this.saveError = '';
      this.resetForm(this.scheduleItem);
      this.show = false;
    },

    toRecurrenceRuleString(frequency, interval) {
      return new RRule({
        freq: scheduling.iCal.labelToRRuleFrequency(frequency),
        interval: interval,
      }).toString();
    },

    fromRecurrenceRule(recurrenceRule) {
      const rule = RRule.fromString(recurrenceRule);
      return {
        frequency: scheduling.iCal.rRuleFrequencyToLabel(rule.options.freq),
        interval: rule.options.interval,
      };
    }
  },

  watch: {
    scheduleItem: {
      immediate: true,
      handler(newVal) {
        if (newVal) {
          this.resetForm(newVal);
        }
      },
    },
    activityTypes: {
      handler(newVal) {
        if (newVal?.length && this.scheduleItem) this.resetForm(this.scheduleItem);
      },
    },
  }
}
</script>

<template>
  <fr-inline gap="small" align="start">
    <fr-select
        v-model="selectedMonth"
        :options="months"
        option-label="label"
        option-value="value"
        :label="monthLabel"
        style="min-width: 140px"
        @update:model-value="handleMonthChange"
    />
    <fr-select
        v-model="selectedDay"
        :options="days"
        :label="dayLabel"
        :disabled="!selectedMonth"
        style="min-width: 90px"
        @update:model-value="emitValue"
    />
  </fr-inline>
</template>

<script>
import { FrInline, FrSelect } from "@feral-auth/vue-components";

export default {
  name: 'MonthDaySelect',

  components: { FrInline, FrSelect },

  props: {
    modelValue: {
      type: String,
      default: null,
    },
    monthLabel: {
      type: String,
      default: 'Month',
    },
    dayLabel: {
      type: String,
      default: 'Day',
    },
  },

  emits: ['update:modelValue'],

  data() {
    return {
      selectedMonth: null,
      selectedDay: null,
      months: [
        { label: 'January',   value: '01', days: 31 },
        // 29, for a leap year: the dates are a month and day in any year
        { label: 'February',  value: '02', days: 29 },
        { label: 'March',     value: '03', days: 31 },
        { label: 'April',     value: '04', days: 30 },
        { label: 'May',       value: '05', days: 31 },
        { label: 'June',      value: '06', days: 30 },
        { label: 'July',      value: '07', days: 31 },
        { label: 'August',    value: '08', days: 31 },
        { label: 'September', value: '09', days: 30 },
        { label: 'October',   value: '10', days: 31 },
        { label: 'November',  value: '11', days: 30 },
        { label: 'December',  value: '12', days: 31 },
      ],
    };
  },

  computed: {
    days() {
      if (!this.selectedMonth) return [];
      const month = this.months.find(m => m.value === this.selectedMonth);
      return Array.from({ length: month.days }, (_, i) => String(i + 1).padStart(2, '0'));
    },
  },

  methods: {
    handleMonthChange() {
      const maxDay = this.months.find(m => m.value === this.selectedMonth)?.days;
      if (this.selectedDay && parseInt(this.selectedDay) > maxDay) {
        this.selectedDay = null;
      }
      this.emitValue();
    },

    emitValue() {
      const value = this.selectedMonth && this.selectedDay
          ? `${this.selectedMonth}-${this.selectedDay}`
          : null;
      this.$emit('update:modelValue', value);
    },

    initFromValue(val) {
      if (val && val.length === 5) {
        this.selectedMonth = val.substring(0, 2);
        this.selectedDay = val.substring(3, 5);
      } else {
        this.selectedMonth = null;
        this.selectedDay = null;
      }
    },
  },

  watch: {
    modelValue: {
      immediate: true,
      handler(newVal) {
        this.initFromValue(newVal);
      },
    },
  },
};
</script>

<template>
  <fr-dialog
      v-model="show"
      :title="title"
      persistent
      confirm-text="Confirm"
      @confirm="handleOnSubmit"
  >
    <template #activator="{ props: activatorProps }">
      <!-- a caller's own activator, such as a date field, which calls `open`; a calendar button
           without one -->
      <slot name="activator" :open="open">
        <fr-icon-btn
            v-bind="activatorProps"
            icon="mdi-calendar"
            :label="title"
            :disabled="disabled"
            @click="open"/>
      </slot>
    </template>

    <!-- The library has no one-date picker: FrDateRangeField picks ranges only -->
    <v-date-picker
        v-model="selectedDate"
        label="Select Date"
        required
        locale="en"
        full-width
        show-adjacent-months
    ></v-date-picker>
  </fr-dialog>
</template>

<script>
import { FrDialog, FrIconBtn } from "@feral-auth/vue-components";

export default {
  name: 'DatePickerDialogActivator',

  components: { FrDialog, FrIconBtn },

  props: {
    title: String,
    date: Date,
    onSubmit: Function,
    disabled: Boolean,
  },

  data() {
    return {
      show: false,
      selectedDate: this.date || null,
    }
  },

  methods: {
    open() {
      if (!this.disabled) {
        this.show = true;
      }
    },

    // FrDialog's Cancel closes it itself
    handleOnSubmit() {
      this.onSubmit(this.selectedDate);
      this.show = false;
    },
  },

  watch: {
    // each open starts from the date given now: a cancelled pick is gone, and
    // a date the parent set since (once its data loaded, say) is the one shown
    show(open) {
      if (open) {
        this.selectedDate = this.date || null;
      }
    },
  },
}
</script>
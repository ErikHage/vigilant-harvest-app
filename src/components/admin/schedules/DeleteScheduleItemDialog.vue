<template>
  <fr-dialog
      v-model="show"
      title="Delete Schedule Item"
      size="small"
      persistent
      confirm-text="Delete"
      confirm-color="danger"
      :confirm-disabled="!confirmed"
      @confirm="handleDelete"
      @cancel="handleCancel">
    <template #activator>
      <fr-icon-btn icon="mdi-delete" label="Delete item" color="danger" @click="show = true"/>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-list>
        <fr-list-item title="Activity type" :subtitle="scheduleItem.activityType"/>
        <fr-list-item v-if="scheduleItem.subType" title="Subcategory" :subtitle="scheduleItem.subType"/>
        <fr-list-item title="Recurrence" :subtitle="recurrenceText(scheduleItem.recurrenceRule)"/>
        <fr-list-item title="Date(s)" :subtitle="getDateRange(scheduleItem)"/>
        <fr-list-item v-if="scheduleItem.notes" title="Notes" :subtitle="scheduleItem.notes"/>
      </fr-list>

      <fr-divider/>

      <fr-toggle-switch v-model="confirmed" label="I want to delete this item"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrDialog, FrDivider, FrIconBtn, FrList, FrListItem, FrStack, FrToggleSwitch } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';
import scheduling from "@/utils/scheduling";
import { RRule } from 'rrule';

export default {
  name: 'DeleteScheduleItemDialog',

  components: { FrAlert, FrDialog, FrDivider, FrIconBtn, FrList, FrListItem, FrStack, FrToggleSwitch },

  props: {
    scheduleItem: {
      type: Object,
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
      confirmed: false,
    };
  },

  methods: {
    async handleDelete() {
      this.saveError = '';
      try {
        await this.onSubmit(this.scheduleItem.entryId);
      } catch (err) {
        this.saveError = saveFailureMessage(err, "Couldn't delete. Try again.");
        return;
      }
      this.show = false;
      this.confirmed = false;
    },

    handleCancel() {
      this.saveError = '';
      this.show = false;
      this.confirmed = false;
    },

    getDateRange(scheduleItem) {
      return scheduling.getFormattedDateRange(scheduleItem.startDate, scheduleItem.endDate);
    },

    // as the schedule's page shows it; the service lets an item have no rule
    recurrenceText(recurrenceRule) {
      return recurrenceRule ? RRule.fromString(recurrenceRule).toText() : '';
    },
  },
};
</script>

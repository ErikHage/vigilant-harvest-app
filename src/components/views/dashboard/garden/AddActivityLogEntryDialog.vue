<template>
  <fr-dialog
      v-model="show"
      title="Log Activity"
      size="large"
      persistent
      confirm-text="Confirm"
      :confirm-disabled="!canConfirm"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="neutral" icon="mdi-book-open-page-variant" @click="show = true">Log Activity</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-date-field v-model="entryDay" id="activity-entry-date" label="Entry Date"/>
      <fr-select
          v-model="activityType"
          :options="activityTypes"
          option-label="name"
          label="Activity"
          return-object
          @update:model-value="onActivityTypeChanged"
      />
      <fr-select
          v-model="activitySubType"
          :options="activitySubTypes"
          option-label="name"
          label="SubType"
          return-object
      />
      <fr-textarea v-model="comments" label="Comments" rows="10"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDateField, FrDialog, FrSelect, FrStack, FrTextarea } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';
import dayjs from 'dayjs';

import { toLocalDateTime } from '@/utils/dates';
import { isChosen } from '@/utils/form-rules';

export default {
  name: "AddActivityLogEntryDialog",

  components: {
    FrAlert,
    FrBtn,
    FrDateField,
    FrDialog,
    FrSelect,
    FrStack,
    FrTextarea,
  },

  props: {
    activityTypes: {
      type: Array,
      default: () => [],
    },
    onSubmit: {
      type: Function,
      required: true,
    },
    onCancel: {
      type: Function,
      required: true,
    },
  },

  data() {
    return {
      saveError: '',
      show: false,

      entryDate: dayjs(),
      activityType: null,
      activitySubType: null,
      comments: '',
    };
  },

  computed: {
    // the field's day; a pick is that day's midnight, as the old picker's was,
    // and the entry keeps the time it was opened at until then
    entryDay: {
      get() {
        return this.entryDate.format('YYYY-MM-DD');
      },
      set(day) {
        if (day) {
          this.entryDate = dayjs(day);
        }
      },
    },

    // what the service requires: an activity
    canConfirm() {
      return isChosen(this.activityType);
    },

    activitySubTypes() {
      if (this.activityType != null) {
        return this.activityType.subTypes;
      }
      return [];
    },
  },

  methods: {
    resetData() {
      this.entryDate = dayjs();
      this.activityType = null;
      this.activitySubType = null;
      this.comments = '';
    },

    handleCancel() {
      this.saveError = '';
      this.show = false;
      this.resetData();
      this.onCancel();
    },

    async handleSubmit() {
      const entry = {
        entryDate: toLocalDateTime(this.entryDate),
        activityType: this.activityType.name,
        subType: this.activitySubType?.name ?? null,
        comments: this.comments,
      };
      this.saveError = '';
      try {
        await this.onSubmit(entry);
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.show = false;
      this.resetData();
    },

    onActivityTypeChanged() {
      this.activitySubType = null;
    },
  },

  watch: {
    // done now: the time it's opened, not when the page was, or when the
    // dialog last closed
    show(open) {
      if (open) {
        this.entryDate = dayjs();
      }
    },
  },
}
</script>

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
      <fr-field-group label="Entry Date">
        <fr-inline align="center">
          <date-picker-dialog-activator
              :on-submit="setDateValue"
              title="Entry Date"
              :date="entryDate.toDate()"/>
          <fr-text variant="subtitle1">{{ entryDate.format('YYYY-MM-DD') }}</fr-text>
        </fr-inline>
      </fr-field-group>
      <fr-select
          v-model="activityType"
          :options="activityTypes"
          option-label="name"
          label="Activity"
          return-object
          @update:model-value="onActivityTypeChanged"
      />
      <fr-select v-model="activitySubType" :options="activitySubTypes" label="SubType"/>
      <fr-textarea v-model="comments" label="Comments" rows="10"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrFieldGroup, FrInline, FrSelect, FrStack, FrText, FrTextarea } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';
import dayjs from 'dayjs';

import DatePickerDialogActivator from "@/components/utils/DatePickerDialogActivator.vue";
import { toLocalDateTime } from '@/utils/dates';
import { isChosen } from '@/utils/form-rules';

export default {
  name: "AddActivityLogEntryDialog",

  components: {
    DatePickerDialogActivator,
    FrAlert,
    FrBtn,
    FrDialog,
    FrFieldGroup,
    FrInline,
    FrSelect,
    FrStack,
    FrText,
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
    setDateValue(date) {
      this.entryDate = dayjs(date);
    },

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
        subType: this.activitySubType,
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

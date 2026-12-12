<template>
  <fr-dialog
      v-model="show"
      title="Record Journal Entry"
      persistent
      confirm-text="Confirm"
      :confirm-disabled="!canConfirm"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="neutral" icon="mdi-book-open-page-variant" @click="show = true">Record Entry</fr-btn>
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
      <fr-textarea v-model="entryText" label="Journal entry..." rows="10"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrFieldGroup, FrInline, FrStack, FrText, FrTextarea } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';
import dayjs from 'dayjs';

import DatePickerDialogActivator from "@/components/utils/DatePickerDialogActivator.vue";
import { toLocalDateTime } from '@/utils/dates';
import { hasText } from '@/utils/form-rules';

export default {
  name: "AddJournalEntryDialog",

  components: {
    DatePickerDialogActivator,
    FrAlert,
    FrBtn,
    FrDialog,
    FrFieldGroup,
    FrInline,
    FrStack,
    FrText,
    FrTextarea,
  },

  props: {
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
      entryText: '',
    };
  },

  computed: {
    // the service takes an empty entry, which shows as a blank one
    canConfirm() {
      return hasText(this.entryText);
    },
  },

  methods: {
    setDateValue(date) {
      this.entryDate = dayjs(date);
    },

    resetData() {
      this.entryDate = dayjs();
      this.entryText = '';
    },

    handleCancel() {
      this.saveError = '';
      this.show = false;
      this.resetData();
      this.onCancel();
    },

    async handleSubmit() {
      this.saveError = '';
      try {
        await this.onSubmit({
          entryDate: toLocalDateTime(this.entryDate),
          entry: this.entryText,
        });
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.show = false;
      this.resetData();
    },
  },

  watch: {
    // written now: the time it's opened, not when the page was, or when the
    // dialog last closed
    show(open) {
      if (open) {
        this.entryDate = dayjs();
      }
    },
  },
}
</script>

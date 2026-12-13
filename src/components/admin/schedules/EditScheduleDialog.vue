<template>
  <fr-dialog
      v-model="show"
      title="Edit Activity Schedule"
      size="small"
      persistent
      confirm-text="Save"
      :confirm-disabled="isSaveDisabled"
      @confirm="handleSaveSchedule"
      @cancel="handleOnCancel">
    <template #activator>
      <fr-icon-btn icon="mdi-pencil" label="Edit schedule" @click="show = true"/>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-text-field v-model="form.activityScheduleName" label="Activity Schedule Name"/>
      <fr-textarea v-model="form.description" label="Description"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrDialog, FrIconBtn, FrStack, FrTextField, FrTextarea } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';
import { hasText } from '@/utils/form-rules';

export default {
  name: 'EditScheduleDialog',

  components: { FrAlert, FrDialog, FrIconBtn, FrStack, FrTextField, FrTextarea },

  props: {
    activitySchedule: {
      type: Object,
      required: true,
    },
    onSubmit: {
      type: Function,
    },
  },

  data() {
    return {
      show: false,
      saveError: '',
      form: {
        activityScheduleId: '',
        activityScheduleName: '',
        description: '',
      },
    };
  },

  computed: {
    isSaveDisabled() {
      return !hasText(this.form.activityScheduleName);
    },
  },

  methods: {
    resetForm(schedule) {
      this.form.activityScheduleId = schedule.activityScheduleId;
      this.form.activityScheduleName = schedule.name;
      this.form.description = schedule.description;
    },

    async handleSaveSchedule() {
      this.saveError = '';
      try {
        await this.onSubmit({
          activityScheduleId: this.form.activityScheduleId,
          name: this.form.activityScheduleName.trim(),
          description: this.form.description,
        });
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.show = false;
    },

    // back to the schedule, so the next open doesn't show a cancelled edit
    handleOnCancel() {
      this.saveError = '';
      this.resetForm(this.activitySchedule);
      this.show = false;
    },
  },

  watch: {
    activitySchedule: {
      immediate: true,
      handler(newVal) {
        if (newVal) {
          this.resetForm(newVal);
        }
      },
    },
  }
};
</script>

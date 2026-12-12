<template>
  <fr-dialog
      v-model="show"
      title="Create Activity Schedule"
      size="small"
      persistent
      confirm-text="Create"
      :confirm-disabled="isCreateDisabled"
      @confirm="handleSaveSchedule"
      @cancel="handleOnCancel">
    <template #activator>
      <fr-btn icon="mdi-plus" @click="show = true">Create Activity Schedule</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-text-field v-model="form.activityScheduleName" label="Activity Schedule Name"/>
      <fr-textarea v-model="form.description" label="Description"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrStack, FrTextField, FrTextarea } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';
import { hasText } from '@/utils/form-rules';

export default {
  name: 'CreateScheduleDialog',

  components: { FrAlert, FrBtn, FrDialog, FrStack, FrTextField, FrTextarea },

  props: {
    onSubmit: {
      type: Function,
    },
  },

  data() {
    return {
      show: false,
      saveError: '',
      form: {
        activityScheduleName: '',
        description: '',
      },
    };
  },

  computed: {
    isCreateDisabled() {
      return !hasText(this.form.activityScheduleName);
    },
  },

  methods: {
    resetForm() {
      this.form = {
        activityScheduleName: '',
        description: '',
      };
    },

    async handleSaveSchedule() {
      this.saveError = '';
      try {
        await this.onSubmit({
          name: this.form.activityScheduleName.trim(),
          description: this.form.description,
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
  },
};
</script>

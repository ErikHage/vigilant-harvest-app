<template>
  <fr-dialog
      v-model="show"
      title="Retire Planting"
      persistent
      confirm-text="Confirm"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="warning" @click="show = true">Retire</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-text variant="subtitle1">Do you really want to retire {{ planting.name }}?</fr-text>
      <fr-textarea v-model="form.comment" label="Comment (optional)" rows="4"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrStack, FrText, FrTextarea } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';

import plantingUtils from '../../utils/plantings';

const { plantingActions } = plantingUtils;

export default {
  name: "RetirePlantingActionDialog",

  components: {
    FrAlert,
    FrBtn,
    FrDialog,
    FrStack,
    FrText,
    FrTextarea,
  },

  props: {
    planting: {
      type: Object,
    },
    onSubmit: {
      type: Function,
      required: true,
    },
  },

  data() {
    return {
      saveError: '',
      show: false,
      form: {
        comment: null,
      }
    };
  },

  methods: {
    async handleSubmit() {
      this.saveError = '';
      try {
        await this.onSubmit(plantingActions.retire, {
          comment: this.form.comment,
        });
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.show = false;
    },

    handleCancel() {
      this.saveError = '';
      this.show = false;
    },
  },

  watch: {
    // each open starts afresh, so a cancelled comment is gone
    show(open) {
      if (open) {
        this.form = { comment: null };
      }
    },
  },
}
</script>
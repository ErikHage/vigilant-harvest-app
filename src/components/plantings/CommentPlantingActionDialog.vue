<template>
  <fr-dialog
      v-model="show"
      title="Comment"
      persistent
      confirm-text="Confirm"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="neutral" @click="show = true">Comment</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-textarea v-model="comment" rows="4"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrStack, FrTextarea } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';

import plantingUtils from '../../utils/plantings';

const { plantingActions } = plantingUtils;

export default {
  name: "CommentPlantingActionDialog",

  components: {
    FrAlert,
    FrBtn,
    FrDialog,
    FrStack,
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
      comment: null,
    };
  },

  methods: {
    async handleSubmit() {
      this.saveError = '';
      try {
        await this.onSubmit(plantingActions.comment, {
          comment: this.comment,
        });
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.closeDialog();
    },

    handleCancel() {
      this.saveError = '';
      this.closeDialog();
    },

    closeDialog() {
      this.show = false;
      this.comment = null;
    },
  },
}
</script>
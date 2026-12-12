<template>
  <fr-dialog
      v-model="show"
      title="Delete Planting"
      persistent
      confirm-text="Confirm"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="danger" @click="show = true">Delete</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-text variant="subtitle1">Do you really want to delete {{ planting.name }}?</fr-text>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrStack, FrText } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';

import plantingUtils from '../../utils/plantings';

const { plantingActions } = plantingUtils;

export default {
  name: "DeletePlantingActionDialog",

  components: {
    FrAlert,
    FrBtn,
    FrDialog,
    FrStack,
    FrText,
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
    };
  },

  methods: {
    async handleSubmit() {
      this.saveError = '';
      try {
        await this.onSubmit(plantingActions.delete, {});
      } catch (err) {
        this.saveError = saveFailureMessage(err, "Couldn't delete. Try again.");
        return;
      }
      this.show = false;
    },

    handleCancel() {
      this.saveError = '';
      this.show = false;
    },
  },
}
</script>
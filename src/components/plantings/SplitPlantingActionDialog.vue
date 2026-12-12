<template>
  <fr-dialog
      v-model="show"
      title="Split Planting"
      persistent
      confirm-text="Confirm"
      :confirm-disabled="!canConfirm"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="warning" @click="show = true">Split</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-inline justify="space-between" align="center">
        <fr-text variant="subtitle1">Splits:</fr-text>
        <fr-icon-btn icon="mdi-plus" label="Add Split" @click="addSplit"/>
      </fr-inline>
      <fr-grid
          v-for="(split, index) in form.splits"
          :key="index"
          class="split-row"
          :weights="[3, 1]"
          :min-item-width="80"
          gap="small">
        <fr-text-field
            v-model="split.name"
            label="Name"
            :placeholder="`Split ${index + 1} name`"/>
        <fr-text-field
            v-model.number="split.count"
            label="Count"
            type="number"
            placeholder="Count"/>
      </fr-grid>

      <fr-text v-if="splitsTotalTooMany" color="danger">
        The splits total {{ splitsTotal }}, more than the {{ planting.numberSown }} sown.
      </fr-text>
      <fr-textarea v-model="form.comment" label="Comment (optional)" rows="4"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrGrid, FrIconBtn, FrInline, FrStack, FrText, FrTextarea, FrTextField } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';
import plantingUtils from '../../utils/plantings';
import { hasText, isWholeNumber } from '@/utils/form-rules';

const { plantingActions } = plantingUtils;

export default {
  name: "SplitPlantingActionDialog",

  components: {
    FrAlert,
    FrBtn,
    FrDialog,
    FrGrid,
    FrIconBtn,
    FrInline,
    FrStack,
    FrText,
    FrTextarea,
    FrTextField,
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
        splits: [],
      },
    };
  },

  computed: {
    splitsTotal() {
      return this.form.splits.reduce((total, split) => total + (Number(split.count) || 0), 0);
    },

    // what was sown is the most the splits can take; with nothing recorded, the service checks
    splitsTotalTooMany() {
      const sown = this.planting?.numberSown;
      return Number.isInteger(sown) && this.splitsTotal > sown;
    },

    // at least one split, each named, of at least one plant, and no more than were sown
    canConfirm() {
      return this.form.splits.length > 0
          && this.form.splits.every(split => hasText(split.name) && isWholeNumber(split.count, 1))
          && !this.splitsTotalTooMany;
    },


  },

  methods: {
    addSplit() {
      this.form.splits.push({
        name: '',
        count: 0,
      })
    },

    getDataToSubmit() {
      return {
        sourcePlantingId: this.planting.plantingId,
        comment: this.form.comment,
        splits: this.form.splits,
      };
    },

    async handleSubmit() {
      this.saveError = '';
      try {
        await this.onSubmit(plantingActions.split, this.getDataToSubmit());
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.show = false;
      this.resetForm();
    },

    handleCancel() {
      this.saveError = '';
      this.show = false;
      this.resetForm();
    },

    resetForm() {
      this.form = {
        comment: null,
        splits: [],
      }
    },
  },
}
</script>

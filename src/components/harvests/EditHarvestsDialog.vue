<template>
  <fr-dialog
      :model-value="show"
      @update:model-value="() => {}"
      title="Edit Harvests"
      size="large"
      persistent
      confirm-text="Update"
      :confirm-disabled="!canUpdate"
      @confirm="handleSubmit"
      @cancel="handleCancel">
    <fr-stack>
      <fr-alert v-if="errorMessage" color="danger" :text="errorMessage"/>

      <fr-stack
          v-for="harvest in harvestsCopy"
          :key="harvest.harvestId"
          gap="small"
          class="harvest-row"
          :class="{ removed: isRemoved(harvest) }">
        <fr-grid :weights="[1, 4, 4, 3]" :min-item-width="40" align="center">
          <fr-icon-btn
              :icon="isRemoved(harvest) ? 'mdi-undo' : 'mdi-delete-outline'"
              :label="isRemoved(harvest) ? 'Keep' : 'Remove'"
              :color="isRemoved(harvest) ? undefined : 'danger'"
              size="small"
              @click="toggleRemoved(harvest)"/>
          <fr-stack gap="small" align="start">
            <fr-text color="success" class="planting-name">{{ harvest.plantingName }}</fr-text>
            <fr-text variant="caption" muted class="plant-name">{{ harvest.plantName }}</fr-text>
          </fr-stack>
          <fr-select
              v-model="harvest.harvestTypeId"
              :options="harvestTypes"
              option-label="harvestTypeName"
              option-value="harvestTypeId"
              label="Type"
              :disabled="isRemoved(harvest)"/>
          <fr-text-field
              v-model.number="harvest.quantity"
              type="number"
              step="1"
              label="Quantity"
              :disabled="isRemoved(harvest)"
              :error="quantityError(harvest)"/>
        </fr-grid>

        <fr-text v-if="isRemoved(harvest)" variant="caption" muted>Removed on Update</fr-text>

        <fr-inline v-if="mergeWarning(harvest)" class="merge-warning" gap="small" align="center">
          <fr-icon icon="mdi-alert-outline" size="small" color="warning"/>
          <fr-text variant="caption" color="warning">{{ mergeWarning(harvest) }}</fr-text>
        </fr-inline>
      </fr-stack>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import {
  FrAlert, FrDialog, FrGrid, FrIcon, FrIconBtn, FrInline, FrSelect, FrStack, FrText, FrTextField,
} from "@feral-auth/vue-components";
import harvestUtils from "@/utils/harvest-utils";
import { isWholeNumber } from '@/utils/form-rules';

export default {
  name: 'EditHarvestsDialog',

  components: {
    FrAlert,
    FrDialog,
    FrGrid,
    FrIcon,
    FrIconBtn,
    FrInline,
    FrSelect,
    FrStack,
    FrText,
    FrTextField,
  },

  props: {
    show: Boolean,
    harvests: Array,
    harvestTypes: {
      type: Array,
      default: () => [],
    },
    errorMessage: {
      type: String,
      default: '',
    },
    onSubmit: Function,
    onCancel: Function,
  },

  data() {
    return {
      harvestsCopy: [],
      // the ids of the harvests to delete on Update
      removedIds: [],
    };
  },

  watch: {
    harvests: {
      immediate: true,
      handler(newHarvests) {
        // copy each harvest, the originals are the same objects the page renders from
        this.harvestsCopy = newHarvests.map(harvest => ({ ...harvest }));
        this.removedIds = [];
      },
    },
  },

  computed: {
    keptHarvests() {
      return this.harvestsCopy.filter(harvest => !this.isRemoved(harvest));
    },

    // each kept quantity a whole number of at least 1: the service requires
    // more than nothing, and stores whole numbers, rounding a fraction
    canUpdate() {
      return this.keptHarvests.every(harvest => isWholeNumber(harvest.quantity, 1));
    },

    // the service allows at most one harvest per planting per day per type, so rows that
    // collide on that pair get folded into one and their quantities summed
    mergeGroups() {
      return this.keptHarvests.reduce((acc, harvest) => {
        const key = `${harvest.plantingId}::${harvest.harvestTypeId}`;

        if (!acc[key]) {
          acc[key] = {count: 0, quantity: 0};
        }

        acc[key].count += 1;
        acc[key].quantity += Number(harvest.quantity) || 0;
        return acc;
      }, {});
    },
  },

  methods: {
    harvestTypeName(harvestTypeId) {
      return harvestUtils.harvestTypeNameById(this.harvestTypes, harvestTypeId);
    },

    isRemoved(harvest) {
      return this.removedIds.includes(harvest.harvestId);
    },

    toggleRemoved(harvest) {
      this.removedIds = this.isRemoved(harvest)
          ? this.removedIds.filter(id => id !== harvest.harvestId)
          : [...this.removedIds, harvest.harvestId];
    },

    // a fraction is the one case worth saying why: the box takes it, and
    // Update waits
    quantityError(harvest) {
      const quantity = harvest.quantity;
      return !this.isRemoved(harvest) && typeof quantity === 'number' && quantity > 0 && !Number.isInteger(quantity)
          ? 'A whole number'
          : undefined;
    },

    // in the type's label, as the rest of the app shows it: none for
    // unspecified
    mergeWarning(harvest) {
      if (this.isRemoved(harvest)) {
        return '';
      }
      const group = this.mergeGroups[`${harvest.plantingId}::${harvest.harvestTypeId}`];

      if (!group || group.count < 2) {
        return '';
      }

      const total = harvestUtils.formatQuantity(group.quantity, this.harvestTypeName(harvest.harvestTypeId));
      return `Same planting and type as another row. Saving combines these into one ${total} harvest.`;
    },

    handleCancel() {
      this.onCancel();
    },

    // the harvests kept, as edited, and the ids of those removed
    handleSubmit() {
      this.onSubmit(this.keptHarvests, this.removedIds);
    },
  }
}
</script>

<style scoped>
.removed .planting-name,
.removed .plant-name {
  text-decoration: line-through;
}
</style>

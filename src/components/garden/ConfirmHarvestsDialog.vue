<template>
  <fr-dialog
      :model-value="show"
      @update:model-value="() => {}"
      :title="`Confirm Harvests [${harvestDateString}]`"
      size="large"
      persistent
      confirm-text="Confirm"
      :confirm-disabled="saving"
      :confirm-loading="saving"
      @confirm="onConfirm"
      @cancel="onCancel">
    <fr-stack>
      <fr-inline
          v-for="harvestFormRecord in newHarvests"
          :key="harvestFormRecord.plantingId"
          class="confirm-row"
          align="center">
        <fr-stack gap="small" align="start">
          <fr-text color="success" class="planting-name">{{ harvestFormRecord.plantingName }}</fr-text>
          <fr-text variant="caption" muted class="plant-name">{{ harvestFormRecord.plotName }}:{{ harvestFormRecord.plantName }}</fr-text>
        </fr-stack>
        <fr-chip
            class="vivid"
            color="amber"
            :label="`+${formatQuantity(harvestFormRecord.quantity, harvestTypeName(harvestFormRecord.harvestTypeId))}`"/>
      </fr-inline>
    </fr-stack>

    <template #actions>
      <fr-btn color="warning" :disabled="saving" @click="onBack">Back</fr-btn>
    </template>
  </fr-dialog>
</template>

<script>
import { FrBtn, FrChip, FrDialog, FrInline, FrStack, FrText } from "@feral-auth/vue-components";
import harvestUtils from "@/utils/harvest-utils";

export default {
  name: "ConfirmHarvestsDialog",

  components: { FrBtn, FrChip, FrDialog, FrInline, FrStack, FrText },

  props: {
    show: {
      type: Boolean,
      required: true,
    },
    harvestDate: {
      type: Date,
      required: true,
    },
    harvests: {
      type: Array,
      required: true,
    },
    harvestTypes: {
      type: Array,
      default: () => [],
    },
    onConfirm: {
      type: Function,
      required: true,
    },
    onBack: {
      type: Function,
      required: true,
    },
    onCancel: {
      type: Function,
      required: true,
    },
    // the harvests are saving: Confirm waits
    saving: {
      type: Boolean,
      default: false,
    },
  },

  computed: {
    newHarvests() {
      return this.harvests;
    },

    harvestDateString() {
      return this.harvestDate.toDateString();
    },
  },

  methods: {
    // the form holds the chosen type id, so resolve the name rather than the plant default
    harvestTypeName(harvestTypeId) {
      return harvestUtils.harvestTypeNameById(this.harvestTypes, harvestTypeId);
    },

    formatQuantity(quantity, harvestType) {
      return harvestUtils.formatQuantity(quantity, harvestType);
    },
  },
}
</script>

<style scoped>
/* The library pales a hue chip's text toward the theme's text colour. This keeps the hue */
.fr-chip.vivid.text-amber {
  color: var(--fr-hue);
}
</style>

<template>
  <fr-stack v-if="planting">
    <fr-grid :max-columns="2" align="center">
      <fr-text-field
          v-model="planting.name"
          label="Name"
          :disabled="isFieldEditDisabled()"/>
      <fr-date-field
          :model-value="toLocalDate(planting.targetPlantingDate)"
          id="target-planting-date"
          label="Target Planting Date"
          placeholder="--"
          :disabled="isFieldEditDisabled(['CREATED', 'STARTED'])"
          @update:model-value="planting.targetPlantingDate = $event"/>
    </fr-grid>

    <fr-grid :max-columns="2">
      <fr-text-field :model-value="createdAt" label="Created At" disabled/>
      <fr-text-field :model-value="lastModifiedAt" label="Last Updated" disabled/>
    </fr-grid>

    <fr-grid :max-columns="2">
      <fr-text-field
          v-model="planting.seedSource"
          label="source"
          :disabled="isFieldEditDisabled()"/>
      <fr-text-field
          v-model="planting.lotNumber"
          label="Lot#"
          :disabled="isFieldEditDisabled()"/>
    </fr-grid>

    <fr-grid :max-columns="2">
      <fr-text-field :model-value="planting.currentPlantingYear" label="Current Planting Year" disabled/>
      <fr-text-field :model-value="plantingYearsDisplay" label="Planting Years" disabled/>
    </fr-grid>

    <fr-grid :max-columns="2" align="end">
      <fr-inline align="end">
        <fr-icon-btn
            icon="mdi-sprout-outline"
            label="Open Plant"
            @click="navigateToPlantDetails(planting.plantId)"/>
        <fr-autocomplete
            v-model="planting.plantId"
            class="flex-grow-1"
            :options="sortedPlants"
            option-label="friendlyName"
            option-value="plantId"
            label="Select Plant"
            :disabled="isFieldEditDisabled(['CREATED'])"
            clearable/>
      </fr-inline>
      <fr-text-field
          v-model.number="planting.leadTimeWeeks"
          label="Transplant Lead Time (weeks)"
          type="number"
          :disabled="isFieldEditDisabled(['CREATED'])"/>
    </fr-grid>

    <fr-divider>Sowing</fr-divider>

    <fr-grid :max-columns="2" align="center">
      <fr-text-field
          v-model.number="planting.numberSown"
          label="Number Sown"
          type="number"
          min="1"
          :disabled="isFieldEditDisabled(['STARTED'])"/>
      <fr-date-field
          :model-value="toLocalDate(planting.sowDate)"
          id="sow-date"
          label="Date sown"
          placeholder="--"
          :disabled="isFieldEditDisabled(['STARTED'])"
          @update:model-value="planting.sowDate = $event"/>
    </fr-grid>

    <fr-divider>Planting</fr-divider>

    <fr-grid :max-columns="3" align="center">
      <fr-select
          v-model="planting.plotId"
          :options="sortedPlots"
          option-label="friendlyName"
          option-value="plotId"
          label="Plot"
          :disabled="isFieldEditDisabled(['PLANTED'])"
          clearable/>
      <fr-text-field
          v-model.number="planting.numberTransplanted"
          label="Number Planted"
          type="number"
          min="1"
          :disabled="isFieldEditDisabled(['PLANTED'])"/>
      <fr-date-field
          :model-value="toLocalDate(planting.transplantDate)"
          id="transplant-date"
          label="Date planted"
          placeholder="--"
          :disabled="isFieldEditDisabled(['PLANTED'])"
          @update:model-value="planting.transplantDate = $event"/>
    </fr-grid>
  </fr-stack>
</template>

<script>
import {
  FrAutocomplete, FrDateField, FrDivider, FrGrid, FrIconBtn, FrInline, FrSelect, FrStack, FrTextField,
} from "@feral-auth/vue-components";
import plantingUtils from '@/utils/plantings';
import sorting from "@/utils/sorting";
import { toLocalDate } from '@/utils/dates';

const {plantingStatusesList} = plantingUtils;

export default {
  name: "PlantingDetailsTab",
  components: {
    FrAutocomplete,
    FrDateField,
    FrDivider,
    FrGrid,
    FrIconBtn,
    FrInline,
    FrSelect,
    FrStack,
    FrTextField,
  },

  props: {
    planting: Object,
    plants: Array,
    plots: Array,
    enableEdit: Boolean,
  },

  data() {
    return {
      isEditEnabled: false,
    };
  },

  computed: {
    createdAt() {
      return this.planting ? new Date(this.planting.dateCreated).toLocaleString() : '--';
    },

    lastModifiedAt() {
      return this.planting ? new Date(this.planting.dateModified).toLocaleString() : '--';
    },




    sortedPlots() {
      return [...this.plots].sort(sorting.sortByFriendlyName);
    },

    sortedPlants() {
      return [...this.plants].sort(sorting.sortByFriendlyName);
    },

    plantingYearsDisplay() {
      if (this.planting?.plantingYears) {
        let pys = this.planting?.plantingYears;
        if (pys.length > 1) {
          return pys[0] + ' - ' + pys[pys.length - 1];
        }
        if (pys.length === 1) {
          return pys[0];
        }
      }
      return '';
    },
  },

  watch: {
    enableEdit: {
      immediate: true,
      handler(newValue) {
        this.isEditEnabled = newValue;
      },
    },
  },

  methods: {
    toLocalDate,

    navigateToPlantDetails(plantId) {
      this.$router.push({
        name: 'PlantDetailsPage',
        params: {
          plantId,
        },
      });
    },

    isFieldEditDisabled(allowedStatuses = [...plantingStatusesList]) {
      if (!this.isEditEnabled) {
        return true;
      }
      return !allowedStatuses.includes(this.planting.currentStatus);
    },

  },
}
</script>

<style scoped>
.multiline {
  white-space: pre-wrap;
}

</style>

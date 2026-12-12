<template>
  <fr-stack v-if="planting">
    <fr-grid :max-columns="2" align="center">
      <fr-text-field
          v-model="planting.name"
          label="Name"
          :disabled="isFieldEditDisabled()"/>
      <fr-field-group label="Target Planting Date">
        <fr-inline align="center">
          <date-picker-dialog-activator
              :on-submit="setTargetPlantingDateValue"
              title="Set Target Planting Date"
              :date="fromLocalDate(planting.targetPlantingDate)"
              :disabled="isFieldEditDisabled(['CREATED', 'STARTED'])"/>
          <fr-text variant="subtitle1" :muted="isFieldEditDisabled(['CREATED', 'STARTED'])">{{ formattedTargetPlantingDate }}</fr-text>
        </fr-inline>
      </fr-field-group>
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
          :disabled="isFieldEditDisabled(['STARTED'])"/>
      <fr-field-group label="Date sown">
        <fr-inline align="center">
          <date-picker-dialog-activator
              :on-submit="setSowDateValue"
              title="Set Sow Date"
              :date="fromLocalDate(planting.sowDate)"
              :disabled="isFieldEditDisabled(['STARTED'])"/>
          <fr-text variant="subtitle1" :muted="isFieldEditDisabled(['STARTED'])">{{ formattedSowDate }}</fr-text>
        </fr-inline>
      </fr-field-group>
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
          :disabled="isFieldEditDisabled(['PLANTED'])"/>
      <fr-field-group label="Date planted">
        <fr-inline align="center">
          <date-picker-dialog-activator
              :on-submit="setPlantingDateValue"
              title="Set Planting Date"
              :date="fromLocalDate(planting.transplantDate)"
              :disabled="isFieldEditDisabled(['PLANTED'])"/>
          <fr-text variant="subtitle1" :muted="isFieldEditDisabled(['PLANTED'])">{{ formattedPlantingDate }}</fr-text>
        </fr-inline>
      </fr-field-group>
    </fr-grid>
  </fr-stack>
</template>

<script>
import dayjs from 'dayjs';
import {
  FrAutocomplete, FrDivider, FrFieldGroup, FrGrid, FrIconBtn, FrInline, FrSelect, FrStack, FrText, FrTextField,
} from "@feral-auth/vue-components";
import plantingUtils from '@/utils/plantings';
import sorting from "@/utils/sorting";
import DatePickerDialogActivator from "@/components/utils/DatePickerDialogActivator.vue";
import { fromLocalDate } from '@/utils/dates';

const {plantingStatusesList} = plantingUtils;

export default {
  name: "PlantingDetailsTab",
  components: {
    FrAutocomplete,
    FrDivider,
    FrFieldGroup,
    FrGrid,
    FrIconBtn,
    FrInline,
    FrSelect,
    FrStack,
    FrText,
    FrTextField,
    DatePickerDialogActivator,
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

    formattedPlantingDate() {
      return this.planting.transplantDate ?
          dayjs(this.planting.transplantDate).format('YYYY-MM-DD') :
          '--';
    },

    formattedSowDate() {
      return this.planting.sowDate ?
          dayjs(this.planting.sowDate).format('YYYY-MM-DD') :
          '--';
    },

    formattedTargetPlantingDate() {
      return this.planting.targetPlantingDate ?
          dayjs(this.planting.targetPlantingDate).format('YYYY-MM-DD') :
          '--';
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
    fromLocalDate,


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

    setSowDateValue(newDateValue) {
      this.planting.sowDate = newDateValue;
    },

    setPlantingDateValue(newDateValue) {
      this.planting.transplantDate = newDateValue;
    },

    setTargetPlantingDateValue(newDateValue) {
      this.planting.targetPlantingDate = newDateValue;
    },
  },
}
</script>

<style scoped>
.multiline {
  white-space: pre-wrap;
}

</style>

<template>
  <fr-page title="Garden Overview">
    <template #actions>
      <!-- the dialog offers the plots' plantings, so it waits for the first load -->
      <fr-btn :disabled="!initialized" @click="openAddHarvestDialog">Add Harvests</fr-btn>
      <fr-btn color="neutral" @click="toggleShowRetired">{{ showRetired ? "Hide Retired" : "Show Retired" }}</fr-btn>
    </template>

    <load-errors :messages="loadErrors"/>

    <fr-grid :max-columns="3" :min-item-width="320" :stretch="false" align="start">
      <harvest-summary
          v-for="hydratedPlot in hydratedPlots"
          :key="hydratedPlot.plotId"
          :hydrated-plot="hydratedPlot"
          :show-retired="showRetired"/>
    </fr-grid>

    <fr-dialog
        :model-value="dialog"
        @update:model-value="() => {}"
        title="Add Harvests"
        size="large"
        persistent
        confirm-text="Save"
        :confirm-disabled="!canSave"
        @confirm="confirmHarvests"
        @cancel="closeDialog">
      <fr-stack>
        <fr-field-group label="Harvest date">
          <fr-inline align="center">
            <date-picker-dialog-activator
                :on-submit="confirmHarvestDateOverrideDialog"
                title="Override Harvest Date"
                :date="selectedHarvestDate"/>
            <fr-text variant="subtitle1">{{ selectedHarvestDate.toDateString() }}</fr-text>
          </fr-inline>
        </fr-field-group>

        <fr-alert v-if="saveErrorMessage" color="danger" :text="saveErrorMessage"/>

        <fr-select
            :model-value="selectedPlot"
            :options="filteredPlots"
            option-label="friendlyName"
            option-value="plotId"
            label="Select Plot"
            return-object
            @update:model-value="onDialogSelectPlotChange"/>

        <fr-text v-if="selectedPlot && filteredHarvestFormRecords.length === 0">
          There are no plantings to harvest in {{ selectedPlot.friendlyName }}
        </fr-text>

        <template v-if="selectedPlot">
          <fr-grid
              v-for="harvestFormRecord in filteredHarvestFormRecords"
              :key="harvestFormRecord.plantingId"
              class="harvest-row"
              :weights="[5, 4, 3]"
              :min-item-width="100"
              align="center">
            <fr-stack gap="small" align="start">
              <fr-text color="success" class="planting-name">{{ harvestFormRecord.plantingName }}</fr-text>
              <fr-text variant="caption" muted class="plant-name">{{ harvestFormRecord.plantName }}</fr-text>
            </fr-stack>
            <fr-select
                v-model="harvestsForm[harvestFormRecord.plantingId].harvestTypeId"
                :options="harvestTypes"
                option-label="harvestTypeName"
                option-value="harvestTypeId"
                label="Type"/>
            <fr-text-field
                v-model.number="harvestsForm[harvestFormRecord.plantingId].quantity"
                type="number"
                step="1"
                label="Quantity"
                :error="quantityError(harvestsForm[harvestFormRecord.plantingId].quantity)"/>
          </fr-grid>
        </template>
      </fr-stack>
    </fr-dialog>

    <ConfirmHarvestsDialog
        :show="harvestsConfirmDialog"
        :harvest-date="selectedHarvestDate"
        :harvests="harvestsEntered"
        :harvest-types="harvestTypes"
        :on-cancel="closeConfirmDialog"
        :on-back="goBackToHarvestDialog"
        :saving="saving"
        :on-confirm="saveHarvests"/>
  </fr-page>
</template>

<script>

import {mapActions, mapState} from "pinia";
import {useCommonStore, useHarvestsStore, usePlantingsStore, usePlantsStore, usePlotsStore} from "@/store";
import sorting from "@/utils/sorting";
import {
  FrAlert, FrBtn, FrDialog, FrFieldGroup, FrGrid, FrInline, FrPage, FrSelect, FrStack, FrText, FrTextField,
} from "@feral-auth/vue-components";
import HarvestSummary from "@/components/harvests/HarvestSummary.vue";
import DatePickerDialogActivator from "@/components/utils/DatePickerDialogActivator.vue";
import ConfirmHarvestsDialog from "@/components/garden/ConfirmHarvestsDialog.vue";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import harvestUtils from "@/utils/harvest-utils";
import { toLocalDate } from '@/utils/dates';

export default {
  name: 'GardenPage',

  components: {
    ConfirmHarvestsDialog,
    DatePickerDialogActivator,
    LoadErrors,
    HarvestSummary,
    FrAlert,
    FrBtn,
    FrDialog,
    FrFieldGroup,
    FrGrid,
    FrInline,
    FrPage,
    FrSelect,
    FrStack,
    FrText,
    FrTextField,
  },

  data: () => ({
    initialized: false,
    showRetired: false,

    selectedHarvestDate: new Date(),

    dialog: false,
    selectedPlot: null,
    harvestsForm: {},

    harvestsConfirmDialog: false,
    saveErrorMessage: '',
    // a save in flight: Confirm waits for it, so a second press can't file the harvests twice
    saving: false,
  }),

  computed: {
    ...mapState(useCommonStore, {
      plantingYear: 'plantingYear',
    }),

    ...mapState(usePlotsStore, {
      plots: 'plots',
      plotsById: 'plotsById',
    }),

    ...mapState(usePlantsStore, {
      plantsById: 'plantsById',
      harvestTypes: 'harvestTypes',
    }),

    ...mapState(usePlantingsStore, {
      plantings: 'plantings',
    }),

    ...mapState(useHarvestsStore, {
      harvestQuantitiesByPlanting: 'harvestQuantitiesByPlanting',
    }),

    loadErrors() {
      return [
        useHarvestsStore().harvestSummariesLoadError,
        usePlantingsStore().plantingsLoadError,
        usePlantsStore().plantsLoadError,
        usePlantsStore().harvestTypesLoadError,
        usePlotsStore().plotsLoadError,
      ];
    },

    filteredPlots() {
      return [...this.plots].sort(sorting.sortByFriendlyName);
    },

    hydratedPlots() {
      if (this.initialized) {
        const mappedPlots = this.plantings
            // only with a plot, and one that's loaded: the garden is laid out
            // by plot, and the plots' load error says when they didn't load
            .filter(planting => planting.plotId && this.plotsById[planting.plotId])
            .reduce((acc, planting) => {
              if (!acc[planting.plotId]) {
                const plot = this.plotsById[planting.plotId];

                acc[planting.plotId] = {
                  ...plot,
                  plantings: [],
                };
              }

              const plant = this.plantsById[planting.plantId];

              acc[planting.plotId].plantings.push({
                ...planting,
                plant,
                harvestQuantities: this.harvestQuantitiesByPlanting[planting.plantingId] ?? [],
              });

              return acc;
            }, {});

        return Object.values(mappedPlots).sort(sorting.sortByFriendlyName);
      } else {
        return {};
      }
    },

    filteredHarvestFormRecords() {
      return Object.values(this.harvestsForm)
          .filter(this.isRecordInSelectedPlot)
          .filter(this.isRecordNotRetired);
    },

    harvestsEntered() {
      return Object.values(this.harvestsForm).filter(harvest => harvest.quantity > 0);
    },

    // at least one, and each a whole number: the service stores a quantity
    // as one, rounding a fraction
    canSave() {
      return this.harvestsEntered.length > 0 && this.harvestsEntered.every(harvest => Number.isInteger(harvest.quantity));
    },
  },

  methods: {
    ...mapActions(usePlotsStore, [
      'fetchPlots',
    ]),

    ...mapActions(usePlantsStore, [
      'fetchPlants',
      'fetchHarvestTypes',
    ]),

    ...mapActions(usePlantingsStore, [
      'fetchPlantingsByYear',
    ]),

    ...mapActions(useHarvestsStore, [
      'upsertHarvests',
      'fetchHarvestSummariesByYear',
    ]),

    openAddHarvestDialog() {
      this.saveErrorMessage = '';
      // harvested today, the day it's opened: an override from before, and
      // the day the page was opened, are gone
      this.selectedHarvestDate = new Date();
      const tempPlots = this.hydratedPlots;

      for (let i = 0; i < tempPlots.length; i++) {
        const plot = tempPlots[i];
        for (let j = 0; j < plot.plantings.length; j++) {
          const tempPlanting = plot.plantings[j];
          this.harvestsForm[tempPlanting.plantingId] = {
            plotId: plot.plotId,
            plotName: plot.friendlyName,
            plantingId: tempPlanting.plantingId,
            plantingName: tempPlanting.name,
            // a plant that didn't load: the planting is offered without it
            plantName: tempPlanting.plant?.friendlyName,
            harvestTypeId: tempPlanting.plant?.harvesting?.defaultHarvestTypeId
                ?? harvestUtils.unspecifiedHarvestTypeId,
            quantity: 0,
            currentStatus: tempPlanting.currentStatus,
          }
        }
      }

      this.dialog = true;
    },

    // a fraction is the one case worth saying why: the box takes it, and
    // Save waits
    quantityError(quantity) {
      return typeof quantity === 'number' && quantity > 0 && !Number.isInteger(quantity) ? 'A whole number' : undefined;
    },

    onDialogSelectPlotChange(plot) {
      this.selectedPlot = plot;
    },

    isRecordInSelectedPlot(harvestFormRecord) {
      return this.selectedPlot?.plotId === harvestFormRecord.plotId;
    },

    isRecordNotRetired(harvestFormRecord) {
      return harvestFormRecord.currentStatus !== 'RETIRED';
    },

    confirmHarvestDateOverrideDialog(date) {
      this.selectedHarvestDate = date;
    },

    closeDialog() {
      this.clearHarvestFormState();
    },

    confirmHarvests() {
      this.dialog = false;
      this.harvestsConfirmDialog = true;
    },

    goBackToHarvestDialog() {
      this.harvestsConfirmDialog = false;
      this.dialog = true;
    },

    toggleShowRetired() {
      this.showRetired = !this.showRetired;
    },

    closeConfirmDialog() {
      this.clearHarvestFormState();
    },

    async saveHarvests() {
      if (this.saving) {
        return;
      }
      const mappedHarvests = Object.values(this.harvestsForm)
          .filter(h => h.quantity > 0)
          .map(h => ({
            plantingYear: this.plantingYear,
            plantingId: h.plantingId,
            quantity: h.quantity,
            harvestDate: toLocalDate(this.selectedHarvestDate),
            harvestTypeId: h.harvestTypeId,
          }));

      // Save is offered only once a quantity is entered, so there's always one
      this.saving = true;
      try {
        await this.upsertHarvests(mappedHarvests);
      } catch (err) {
        // reopen the entry dialog so the quantities survive a rejected harvest type id
        this.saveErrorMessage = harvestUtils.upsertErrorMessage(err, 'error saving harvests');
        this.goBackToHarvestDialog();
        return;
      } finally {
        this.saving = false;
      }

      this.closeConfirmDialog();
      this.clearHarvestFormState();
      await this.refreshData();
    },

    clearHarvestFormState() {
      this.dialog = false;
      this.harvestsConfirmDialog = false;
      this.harvestsForm = {};
      this.selectedPlot = null;
    },

    async refreshData() {
      await this.fetchPlots();
      await this.fetchPlants();
      await this.fetchHarvestTypes();
      await this.fetchPlantingsByYear(this.plantingYear);
      await this.fetchHarvestSummariesByYear(this.plantingYear);
      this.initialized = true;
    },
  },

  async mounted() {
    await this.refreshData();
  }
}
</script>



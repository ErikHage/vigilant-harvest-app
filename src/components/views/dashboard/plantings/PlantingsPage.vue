<template>
  <fr-page title="Manage Plantings">
    <load-errors :messages="loadErrors"/>

    <fr-card>
      <fr-stack>
        <fr-inline>
          <fr-text-field v-model="searchFilter" label="Search..." clearable/>
          <fr-select v-model="statusFilter" :options="plantingStatuses" label="Status Filter" clearable/>
          <fr-btn @click="openDialog()">Add</fr-btn>
          <fr-btn color="warning" @click="refreshData">Refresh</fr-btn>
        </fr-inline>

        <plantings-table
            :plots-map="plotsById"
            :plants-map="plantsById"
            :plantings="plantings"
            :filter="searchFilter"
            :statusFilter="statusFilter"
            :on-view-clicked="navigateToPlantingDetails"
        />
      </fr-stack>
    </fr-card>

    <add-planting-dialog
        :show="dialog"
        :plants="plants"
        :on-submit="savePlanting"
        :on-cancel="closeDialog"
    />
  </fr-page>
</template>

<script>

import { mapActions, mapState } from "pinia";
import { useCommonStore, usePlantingsStore, usePlantsStore, usePlotsStore } from "@/store";
import { FrBtn, FrCard, FrInline, FrPage, FrSelect, FrStack, FrTextField } from "@feral-auth/vue-components";
import PlantingsTable from "@/components/plantings/PlantingsTable.vue";
import AddPlantingDialog from "@/components/plantings/AddPlantingDialog.vue";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import plantingUtils from '@/utils/plantings';

export default {
  name: 'PlantingsPage',

  components: {
    LoadErrors,
    AddPlantingDialog,
    PlantingsTable,
    FrBtn,
    FrCard,
    FrInline,
    FrPage,
    FrSelect,
    FrStack,
    FrTextField,
  },

  data: () => ({
    dialog: false,
    searchFilter: null,
    statusFilter: null,
    plantingStatuses: plantingUtils.plantingStatusesList,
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
      plants: 'plants',
      plantsById: 'plantsById',
    }),

    ...mapState(usePlantingsStore, {
      plantings: 'plantings',
    }),

    loadErrors() {
      return [
        usePlantingsStore().plantingsLoadError,
        usePlantsStore().plantsLoadError,
        usePlotsStore().plotsLoadError,
      ];
    },
  },

  methods: {
    ...mapActions(usePlotsStore, [
      'fetchPlots',
    ]),

    ...mapActions(usePlantsStore, [
      'fetchPlants',
    ]),

    ...mapActions(usePlantingsStore, [
      'createPlanting',
      'fetchPlantingsByYear',
    ]),

    openDialog() {
      this.dialog = true;
    },

    closeDialog() {
      this.dialog = false;
    },

    navigateToPlantingDetails(planting) {
      this.$router.push({
        name: 'PlantingDetailsPage',
        params: {
          plantingId: planting.plantingId,
        },
      });
    },

    async savePlanting(planting) {
      await this.createPlanting({
        ...planting,
        plantingYear: this.plantingYear,
      });
      this.closeDialog();
      await this.refreshData();
    },

    async refreshData() {
      // together: the store drops another year's plantings only once it's
      // asked for this year's
      await Promise.all([
        this.fetchPlants(),
        this.fetchPlots(),
        this.fetchPlantingsByYear(this.plantingYear),
      ]);
    },
  },

  mounted() {
    this.refreshData();
  }
}
</script>

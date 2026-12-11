<template>
  <v-container fluid>
    <v-row>
      <v-col cols="12">
        <fr-page-title title="Manage Plantings"/>
        <v-spacer></v-spacer>
        <load-errors :messages="loadErrors"/>
      </v-col>
      <v-col cols="12">
        <v-sheet class="pa-4">
          <div class="d-flex">
            <v-text-field
                v-model="searchFilter"
                label="Search..."
                class="search-bar"
                variant="solo"
                density="compact"
                clearable
            />

            <v-select
                v-model="statusFilter"
                class="ml-2"
                :items="plantingStatuses"
                label="Status Filter"
                variant="solo"
                density="compact"
                clearable
            ></v-select>

            <v-btn class="mx-4" color="primary" @click="openDialog()">Add</v-btn>
            <v-btn color="warning" @click="refreshData">Refresh</v-btn>
          </div>

          <plantings-table
              :plots-map="plotsById"
              :plants-map="plantsById"
              :plantings="plantings"
              :filter="searchFilter"
              :statusFilter="statusFilter"
              :on-view-clicked="navigateToPlantingDetails"
          />
        </v-sheet>
      </v-col>
    </v-row>

    <add-planting-dialog
        :show="dialog"
        :plants="plants"
        :on-submit="savePlanting"
        :on-cancel="closeDialog"
    />

  </v-container>
</template>

<script>

import { mapActions, mapState } from "pinia";
import { useCommonStore, usePlantingsStore, usePlantsStore, usePlotsStore } from "@/store";
import { FrPageTitle } from "@feral-auth/vue-components";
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
    FrPageTitle,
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
      await this.fetchPlants();
      await this.fetchPlots();
      await this.fetchPlantingsByYear(this.plantingYear);
    },
  },

  mounted() {
    this.refreshData();
  }
}
</script>
<style scoped>
</style>

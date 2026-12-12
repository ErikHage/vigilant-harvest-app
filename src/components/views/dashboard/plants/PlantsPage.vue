<template>
  <fr-page title="Manage Plants">
    <load-errors :messages="loadErrors"/>

    <fr-card>
      <fr-stack>
        <!-- end: the button lines up with the field, under its label -->
        <fr-inline align="end">
          <fr-text-field v-model="searchFilter" label="Search..." clearable/>
          <fr-btn @click="openDialog()">Add</fr-btn>
        </fr-inline>

        <plants-table
            :plants="plants"
            :filter="searchFilter"
            :on-view-clicked="navigateToPlantDetails"
            :on-edit-clicked="navigateToPlantEdit"
        />
      </fr-stack>
    </fr-card>

    <add-plant-dialog
        :show="dialog"
        :categories="categories"
        :harvest-types="harvestTypes"
        :on-submit="savePlant"
        :on-cancel="closeDialog"
    />
  </fr-page>
</template>

<script>

import {mapActions, mapState} from "pinia";
import {usePlantsStore} from "@/store";
import { FrBtn, FrCard, FrInline, FrPage, FrStack, FrTextField } from "@feral-auth/vue-components";
import PlantsTable from "@/components/plants/PlantsTable.vue";
import AddPlantDialog from "@/components/plants/AddPlantDialog.vue";
import LoadErrors from "@/components/utils/LoadErrors.vue";

export default {
  name: 'PlantsPage',

  components: {
    LoadErrors,
    AddPlantDialog,
    FrBtn,
    FrCard,
    FrInline,
    FrPage,
    FrStack,
    FrTextField,
    PlantsTable,
  },

  data: () => ({
    dialog: false,
    searchFilter: null,
  }),

  computed: {
    ...mapState(usePlantsStore, {
      plants: 'plants',
      categories: 'categories',
      harvestTypes: 'harvestTypes',
    }),

    loadErrors() {
      return [
        usePlantsStore().plantsLoadError,
        usePlantsStore().categoriesLoadError,
        usePlantsStore().harvestTypesLoadError,
      ];
    },
  },

  methods: {
    ...mapActions(usePlantsStore, [
      'upsertPlant',
      'fetchPlants',
      'fetchPlantCategories',
      'fetchHarvestTypes',
    ]),

    async refreshData() {
      await this.fetchPlants();
      await this.fetchPlantCategories();
      await this.fetchHarvestTypes();
    },

    navigateToPlantDetails(plant) {
      this.$router.push({
        name: 'PlantDetailsPage',
        params: {
          plantId: plant.plantId,
        },
      });
    },

    navigateToPlantEdit(plant) {
      this.$router.push({
        name: 'PlantEditPage',
        params: {
          plantId: plant.plantId,
        },
      });
    },

    openDialog() {
      this.dialog = true;
    },

    closeDialog() {
      this.dialog = false;
    },

    async savePlant(plant) {
      await this.upsertPlant(plant);
      this.closeDialog();
      await this.refreshData();
    }
  },

  mounted() {
    this.refreshData();
  }
}
</script>

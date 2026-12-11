<template>
  <v-container fluid>
    <v-row>
      <v-col cols="12">
        <fr-page-title title="Manage Planting Years"/>
        <v-spacer></v-spacer>
        <load-errors :messages="loadErrors"/>
      </v-col>
      <v-col cols="12">
        <v-sheet class="pa-4">
          <div class="d-flex justify-end">
            <v-btn class="mx-4" color="primary" @click="navigateToAddPlantingYearPage">Add Year</v-btn>
          </div>

          <plantings-years-table
              :plantingYears="plantingYears"
              :on-view-clicked="navigateToPlantingYearDetails"
          />
        </v-sheet>
      </v-col>
    </v-row>

  </v-container>
</template>


<script>
import LoadErrors from "@/components/utils/LoadErrors.vue";
import { FrPageTitle } from "@feral-auth/vue-components";
import PlantingsYearsTable from "@/components/years/PlantingYearsTable.vue";
import {mapActions, mapState} from "pinia";
import {usePlantingYearsStore} from "@/store";
import {views} from "@/utils/constants";

export default {
  name: "PlantingYearsPage",

  components: {
    PlantingsYearsTable,
    FrPageTitle,
    LoadErrors,
  },

  data() {
    return {};
  },

  computed: {
    ...mapState(usePlantingYearsStore, {
      plantingYears: 'plantingYears',
    }),

    loadErrors() {
      return [
        usePlantingYearsStore().plantingYearsLoadError,
      ];
    },
  },

  methods: {
    ...mapActions(usePlantingYearsStore, [
      'fetchPlantingYears',
    ]),

    navigateToAddPlantingYearPage() {
      this.$router.push({
        name: views.dashboard.children.years.add.name,
      });
    },

    navigateToPlantingYearDetails(plantingYear) {
      this.$router.push({
        name: views.dashboard.children.years.details.name,
        params: {
          year: plantingYear.plantingYear,
        },
      });
    },
  },

  mounted() {
    this.fetchPlantingYears();
  }
}
</script>

<style scoped>

</style>

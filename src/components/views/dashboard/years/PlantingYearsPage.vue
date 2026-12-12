<template>
  <fr-page title="Manage Planting Years">
    <load-errors :messages="loadErrors"/>

    <fr-card>
      <fr-stack>
        <fr-inline justify="end">
          <fr-btn @click="navigateToAddPlantingYearPage">Add Year</fr-btn>
        </fr-inline>

        <plantings-years-table
            :plantingYears="plantingYears"
            :on-view-clicked="navigateToPlantingYearDetails"
        />
      </fr-stack>
    </fr-card>
  </fr-page>
</template>


<script>
import LoadErrors from "@/components/utils/LoadErrors.vue";
import { FrBtn, FrCard, FrInline, FrPage, FrStack } from "@feral-auth/vue-components";
import PlantingsYearsTable from "@/components/years/PlantingYearsTable.vue";
import {mapActions, mapState} from "pinia";
import {usePlantingYearsStore} from "@/store";
import {views} from "@/utils/constants";

export default {
  name: "PlantingYearsPage",

  components: {
    PlantingsYearsTable,
    FrBtn,
    FrCard,
    FrInline,
    FrPage,
    FrStack,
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

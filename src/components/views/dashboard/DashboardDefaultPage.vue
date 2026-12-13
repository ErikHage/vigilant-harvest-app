<template>
  <fr-page title="Dashboard">
    <fr-stack>
      <fr-card>
        <fr-text align="center">You are logged in to the Vigilant Harvest Garden Tracker!</fr-text>
      </fr-card>

      <planting-year-select-card
          :available-years="availableYears"
          :on-select-year-change="onSelectYearChange"
          :selected-year="plantingYear"/>
    </fr-stack>
  </fr-page>
</template>

<script>

import { FrCard, FrPage, FrStack, FrText } from "@feral-auth/vue-components";
import PlantingYearSelectCard from "@/components/PlantingYearSelectCard.vue";
import { useCommonStore } from "@/store";
import { mapActions, mapState } from "pinia";

export default {
  name: 'DashboardDefaultPage',

  components: { FrCard, FrPage, FrStack, FrText, PlantingYearSelectCard },

  data() {
    return {
      loading: false,
    };
  },

  computed: {
    ...mapState(useCommonStore, {
      availableYears: 'availableYears',
      plantingYear: 'plantingYear',
    }),
  },

  methods: {
    ...mapActions(useCommonStore, [
      'selectPlantingYear',
    ]),

    async onSelectYearChange(year) {
      this.loading = true;
      this.selectPlantingYear(year);
      this.loading = false;
    },

  },
}
</script>

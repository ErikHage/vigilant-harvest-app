<template>
  <!-- Only a parent for the dashboard pages: their links are in the shell's
       drawer, and each page has its own container inside the shell's -->
  <!-- the common store's: the planting years, loaded here for every dashboard page -->
  <load-errors :messages="[plantingYearsLoadError]"/>
  <router-view :key="yearMoves"/>
</template>

<script>

import LoadErrors from "@/components/utils/LoadErrors.vue";
import {mapActions, mapState} from "pinia";
import {useCommonStore} from "@/store";

export default {
  name: 'DashboardPage',

  components: {LoadErrors},

  data() {
    return {
      // a new key mounts the page again
      yearMoves: 0,
    };
  },

  computed: {
    ...mapState(useCommonStore, ['plantingYear', 'plantingYearsLoadError']),
  },

  methods: {
    ...mapActions(useCommonStore, [
      'fetchPlantingYears',
    ]),
  },

  async mounted() {
    const openedOn = this.plantingYear;
    await this.fetchPlantingYears();
    // The page loaded the year the app opened on. If that one doesn't exist,
    // the years moved the app to another, and the page has to load that
    if (this.plantingYear !== openedOn) {
      this.yearMoves += 1;
    }
  }
}
</script>

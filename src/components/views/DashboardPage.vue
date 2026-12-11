<template>
  <!-- Only a parent for the dashboard pages: their links are in the shell's
       drawer, and each page has its own container inside the shell's -->
  <!-- the common store's: the planting years, loaded here for every dashboard page -->
  <load-errors :messages="[plantingYearsLoadError]"/>
  <router-view/>
</template>

<script>

import LoadErrors from "@/components/utils/LoadErrors.vue";
import {mapActions, mapState} from "pinia";
import {useCommonStore} from "@/store";

export default {
  name: 'DashboardPage',

  components: {LoadErrors},

  computed: {
    ...mapState(useCommonStore, ['plantingYearsLoadError']),
  },

  methods: {
    ...mapActions(useCommonStore, [
      'fetchPlantingYears',
    ]),
  },

  async mounted() {
    await this.fetchPlantingYears();
  }
}
</script>

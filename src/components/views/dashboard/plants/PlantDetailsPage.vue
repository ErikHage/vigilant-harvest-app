<template>
  <fr-page :title="plant?.friendlyName">
    <!-- outside the v-if="plant", so a plant that fails to load says so -->
    <load-errors :messages="loadErrors"/>

    <fr-inline v-if="loading" justify="center">
      <fr-spinner size="x-large"/>
    </fr-inline>

    <!-- The category as the card's subtitle: FrPage has no subtitle. On a phone FrPage lines its
         title up with what is in the cards, so a line between the two would stand out of line -->
    <fr-card v-if="plant" :subtitle="`${plant.category} / ${plant.subcategory}`">
      <!-- small: the seven tabs fit side by side on a wide screen. v-if: only the chosen tab is
           mounted -->
      <fr-tabs v-model="tab" :options="tabs" size="small" grow>
        <template #default="{ tab: shown }">
          <plant-details-tab v-if="shown === 'details'" :plant="plant"/>
          <plant-taxonomy-tab v-else-if="shown === 'taxonomy'" :plant="plant"/>
          <plant-sowing-tab v-else-if="shown === 'sowing'" :plant="plant"/>
          <plant-planting-tab v-else-if="shown === 'planting'" :plant="plant"/>
          <plant-growing-tab v-else-if="shown === 'growing'" :plant="plant"/>
          <plant-harvesting-tab v-else-if="shown === 'harvesting'" :plant="plant"/>
          <plant-schedules-tab v-else-if="shown === 'schedules'" :plant="plant"/>
        </template>
      </fr-tabs>
    </fr-card>
  </fr-page>
</template>

<script>
import { mapActions, mapState } from "pinia";
import { usePlantsStore } from "@/store";
import { FrCard, FrInline, FrPage, FrSpinner, FrTabs } from "@feral-auth/vue-components";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import PlantDetailsTab from "@/components/plants/PlantDetailsTab.vue";
import PlantTaxonomyTab from "@/components/plants/PlantTaxonomyTab.vue";
import PlantSowingTab from "@/components/plants/PlantSowingTab.vue";
import PlantPlantingTab from "@/components/plants/PlantPlantingTab.vue";
import PlantGrowingTab from "@/components/plants/PlantGrowingTab.vue";
import PlantHarvestingTab from "@/components/plants/PlantHarvestingTab.vue";
import PlantSchedulesTab from "@/components/plants/PlantSchedulesTab.vue";

export default {
  name: "PlantDetailsPage",

  components: {
    PlantSchedulesTab,
    PlantHarvestingTab,
    PlantGrowingTab,
    PlantPlantingTab,
    PlantSowingTab,
    PlantTaxonomyTab,
    PlantDetailsTab,
    LoadErrors,
    FrCard,
    FrInline,
    FrPage,
    FrSpinner,
    FrTabs,
  },

  data() {
    return {
      tab: 'details',
      tabs: [
        { label: 'Details', value: 'details' },
        { label: 'Taxonomy', value: 'taxonomy' },
        { label: 'Sowing', value: 'sowing' },
        { label: 'Planting', value: 'planting' },
        { label: 'Growing', value: 'growing' },
        { label: 'Harvesting', value: 'harvesting' },
        { label: 'Schedules', value: 'schedules' },
      ],
    };
  },

  computed: {
    loadErrors() {
      return [
        usePlantsStore().plantLoadError,
      ];
    },

    ...mapState(usePlantsStore, {
      plantsById: 'plantsById',
      loading: 'loading',
    }),

    plantId() {
      return this.$route.params.plantId;
    },

    plant() {
      return this.plantsById ? this.plantsById[this.plantId] : null;
    },
  },

  methods: {
    ...mapActions(usePlantsStore, [
      'fetchPlantById',
    ]),

    async refreshData() {
      await this.fetchPlantById(this.plantId);
    },
  },

  mounted() {
    this.refreshData();
  },
}
</script>


<template>
  <fr-page title="Harvest Stats">
    <load-errors :messages="loadErrors"/>

    <fr-stack>
      <harvest-stats-card v-if="totals" class="totals" :harvest-stats="totals"/>

      <!-- on a phone, a narrower inset, so the stats card inside has room -->
      <fr-card :padding="$vuetify.display.xs ? 'x-small' : 'medium'" class="tabs-card">
        <!-- v-show: both tabs stay mounted, so each keeps its choice. The year in
             the key: another year starts them afresh, with nothing chosen -->
        <fr-tabs v-model="tab" :options="kinds" option-label="title" option-value="tab">
          <template #default="{ tab: shown }">
            <harvest-stats-tab
                v-for="kind in kinds"
                v-show="shown === kind.tab"
                :key="`${kind.tab}-${plantingYear}`"
                :harvest-stats="harvestStats[kind.statsType]"
                :label="kind.label"
            />
          </template>
        </fr-tabs>
      </fr-card>
    </fr-stack>
  </fr-page>
</template>

<script>

import {mapActions, mapState} from "pinia";
import {useCommonStore, useHarvestsStore} from "@/store";
import { FrCard, FrPage, FrStack, FrTabs } from "@feral-auth/vue-components";
import HarvestStatsCard from "@/components/harvests/HarvestStatsCard.vue";
import HarvestStatsTab from "@/components/harvests/HarvestStatsTab.vue";
import LoadErrors from "@/components/utils/LoadErrors.vue";

const kinds = [
  { tab: 'plants', title: 'Plants', statsType: 'Plant', label: 'Select Plant to View' },
  { tab: 'plantings', title: 'Plantings', statsType: 'Planting', label: 'Select Planting to View' },
];

export default {
  name: 'HarvestStatsPage',

  components: {
    LoadErrors,
    HarvestStatsCard,
    HarvestStatsTab,
    FrCard,
    FrPage,
    FrStack,
    FrTabs,
  },

  data: () => ({
    kinds,
    tab: 'plants',
  }),

  computed: {
    ...mapState(useCommonStore, {
      plantingYear: 'plantingYear',
    }),

    ...mapState(useHarvestsStore, {
      harvestStats: 'harvestStats',
    }),

    totals() {
      return this.harvestStats.Plant ?? this.harvestStats.Planting ?? null;
    },

    loadErrors() {
      return [
        useHarvestsStore().harvestStatsLoadErrors.Plant,
        useHarvestsStore().harvestStatsLoadErrors.Planting,
      ];
    },
  },

  methods: {
    ...mapActions(useHarvestsStore, [
      'fetchHarvestStats',
    ]),

    async refreshData() {
      await Promise.all(kinds.map(kind => this.fetchHarvestStats(this.plantingYear, kind.statsType)));
    },
  },

  watch: {
    plantingYear() {
      this.refreshData();
    },
  },

  mounted() {
    this.refreshData();
  }
}
</script>

<style scoped>
/* the middle half of the page, as before; the whole width on a tablet or a phone, where
   half would wrap its dates */
.totals {
  width: 50%;
  margin: 0 auto;
}

@media (max-width: 959px) {
  .totals {
    width: 100%;
  }
}
</style>

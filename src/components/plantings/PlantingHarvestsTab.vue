<template>
  <fr-stack>
    <fr-inline align="center" wrap>
      <fr-select
          :model-value="year"
          @update:model-value="year => $emit('update:year', year)"
          :options="years"
          label="Planting Year"
          class="year-select"/>

      <fr-surface
          v-if="sortedHarvests.length > 0"
          class="ml-auto totals"
          padding="small"
          tonal>
        <fr-inline gap="small" align="center" wrap>
          <fr-text weight="medium">Totals</fr-text>
          <fr-chip
              v-for="total in totalsByType"
              :key="total.harvestTypeId"
              size="small"
              :label="formatQuantity(total.quantity, total.harvestType)"/>
        </fr-inline>
      </fr-surface>
    </fr-inline>

    <fr-table v-if="sortedHarvests.length > 0">
      <thead>
        <tr>
          <th>Date</th>
          <th>Quantity</th>
        </tr>
      </thead>
      <tbody>
        <tr
            v-for="harvest in sortedHarvests"
            :key="harvest.harvestId"
        >
          <td>{{ harvest.harvestDate }}</td>
          <td>{{ formatQuantity(harvest.quantity, harvest.harvestType) }}</td>
        </tr>
      </tbody>
    </fr-table>

    <fr-text v-else-if="loaded" muted>No harvests in {{ year }}.</fr-text>
  </fr-stack>
</template>

<script>
import { FrChip, FrInline, FrSelect, FrStack, FrSurface, FrTable, FrText } from "@feral-auth/vue-components";
import harvestUtils from "@/utils/harvest-utils";

// A planting's harvests in one of its years, newest first, with a total for
// each harvest type: pounds can't be added to a count. The page owns the year
// and the search
export default {
  name: "PlantingHarvestsTab",

  components: { FrChip, FrInline, FrSelect, FrStack, FrSurface, FrTable, FrText },

  props: {
    harvests: { type: Array, required: true },
    years: { type: Array, required: true },
    year: Number,
    // false while the year's harvests are on their way, so the empty message
    // doesn't flash first
    loaded: Boolean,
  },

  emits: ['update:year'],

  computed: {
    // YYYY-MM-DD dates sort as the days do
    sortedHarvests() {
      return [...this.harvests].sort((a, b) => b.harvestDate.localeCompare(a.harvestDate));
    },

    totalsByType() {
      const totals = {};
      for (const harvest of this.harvests) {
        const total = totals[harvest.harvestTypeId] ??= {
          harvestTypeId: harvest.harvestTypeId,
          harvestType: harvest.harvestType,
          quantity: 0,
        };
        total.quantity = harvestUtils.addQuantities(total.quantity, harvest.quantity);
      }
      return Object.values(totals).sort(harvestUtils.sortByQuantityDescending);
    },
  },

  methods: {
    formatQuantity(quantity, harvestType) {
      return harvestUtils.formatQuantity(quantity, harvestType);
    },
  },
}
</script>

<style scoped>
.year-select {
  max-width: 200px;
}

</style>

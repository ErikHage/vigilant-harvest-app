<template>
  <!-- on a phone, a narrower inset, so the table has room -->
  <fr-card
      :title="group.plantingName || group.plantName"
      :heading-level="3"
      :padding="$vuetify.display.xs ? 'x-small' : 'medium'"
      class="stats-group-card">
    <fr-stack>
      <fr-stack v-if="group.plantingName" gap="small" class="card-lines">
        <fr-inline gap="small">
          <fr-icon icon="mdi-sprout-outline" size="small"/>
          <fr-text muted>{{ group.plantName }}</fr-text>
        </fr-inline>
        <fr-inline v-if="group.plotName" gap="small">
          <fr-icon icon="mdi-vector-square" size="small"/>
          <fr-text variant="subtitle2" muted>{{ group.plotName }}</fr-text>
        </fr-inline>
      </fr-stack>
      <fr-table>
        <thead>
        <tr>
          <th></th>
          <th v-for="row in group.rows" :key="row.harvestTypeId">{{ row.harvestType }}</th>
        </tr>
        </thead>
        <tbody>
        <tr>
          <th>First Harvest</th>
          <td v-for="row in group.rows" :key="row.harvestTypeId">{{ formatDate(row.firstHarvest) }}</td>
        </tr>
        <tr>
          <th>Last Harvest</th>
          <td v-for="row in group.rows" :key="row.harvestTypeId">{{ formatDate(row.lastHarvest) }}</td>
        </tr>
        <tr>
          <th>Total Harvested</th>
          <td v-for="row in group.rows" :key="row.harvestTypeId">{{ formatQuantity(row.totalQuantity, row) }}</td>
        </tr>
        <tr>
          <th>Average Harvest per Day</th>
          <td v-for="row in group.rows" :key="row.harvestTypeId">
            {{ formatQuantity(toTenths(row.averageHarvestPerDay), row) }}
          </td>
        </tr>
        </tbody>
      </fr-table>
    </fr-stack>
  </fr-card>
</template>

<script>
import dayjs from 'dayjs';
import { FrCard, FrIcon, FrInline, FrStack, FrTable, FrText } from "@feral-auth/vue-components";
import harvestUtils from "@/utils/harvest-utils";

// One planting's, or plant's, stats: a column for each harvest type, since
// totalQuantity and averageHarvestPerDay are per harvest type. The header
// names each column's type, unspecified included, though its quantities
// stay bare
export default {
  name: "StatsCard",

  components: {
    FrCard,
    FrIcon,
    FrInline,
    FrStack,
    FrTable,
    FrText,
  },

  props: {
    // the planting's, or plant's, names, and its stats rows, a row per
    // harvest type, in the order the columns go
    group: {
      type: Object,
      required: true,
    },
  },

  methods: {
    formatQuantity(quantity, row) {
      return harvestUtils.formatQuantity(quantity, row.harvestType);
    },

    // The service divides without rounding: 7 over 3 days is 2.3333333333333335
    toTenths(quantity) {
      return typeof quantity === 'number' ? Math.round(quantity * 10) / 10 : quantity;
    },

    formatDate(date) {
      return date ? dayjs(date).format('ddd MMM DD YYYY') : '---';
    }
  },
}
</script>

<style scoped>
/* on a phone, half the cells' padding, so the columns fit */
@media (max-width: 599px) {
  .stats-group-card :deep(th),
  .stats-group-card :deep(td) {
    padding: 0 8px;
  }
}
</style>

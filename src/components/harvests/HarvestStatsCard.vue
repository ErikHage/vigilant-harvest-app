<template>
  <fr-card>
    <fr-table>
      <tbody>
      <tr>
        <th>First Harvest</th>
        <td>{{ formatDate(harvestStats.firstHarvestDate) }}</td>
      </tr>
      <tr>
        <th>Last Harvest</th>
        <td>{{ formatDate(harvestStats.lastHarvestDate) }}</td>
      </tr>
      <tr>
        <th>Number of Days</th>
        <td>{{ harvestStats.numberOfDays }}</td>
      </tr>
      <tr>
        <th>Number of Harvest Days</th>
        <td>{{ harvestStats.numberOfHarvests }}</td>
      </tr>
      </tbody>
    </fr-table>
  </fr-card>
</template>

<script>
import dayjs from 'dayjs';
import { FrCard, FrTable } from "@feral-auth/vue-components";

export default {
  name: "HarvestStatsCard",

  components: {
    FrCard,
    FrTable,
  },

  props: {
    harvestStats: {
      type: Object,
      required: true,
    },
  },

  methods: {
    formatDate(date) {
      return date ? dayjs(date).format('ddd MMM DD YYYY') : '---';
    }
  },
}
</script>

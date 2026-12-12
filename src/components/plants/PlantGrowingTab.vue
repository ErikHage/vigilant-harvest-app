<template>
  <fr-table>
    <tbody>
    <tr>
      <th class="details-header shrink-column">Sun</th>
      <td>{{ plant.growing.requiredSun }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Days to Maturity</th>
      <td>{{ plant.growing.daysToMaturity}}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Climbing</th>
      <td>{{ yesOrNo(plant.growing.isClimbing) }}</td>
    </tr>
    <tr v-if="plant.growing.isClimbing">
      <th class="details-header shrink-column">Climbing Height (ft)</th>
      <td>{{ plant.growing.climbingHeightFeet }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Mature Size</th>
      <td>{{ plant.growing.plantSize }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Notes</th>
      <td class="multiline-cell">{{ plant.growing.growingNotes }}</td>
    </tr>
    </tbody>
  </fr-table>
</template>

<script>
import { FrTable } from "@feral-auth/vue-components";
import { yesOrNo } from '@/utils/display';

export default {
  name: "PlantGrowingTab",

  components: {
    FrTable,
  },

  props: {
    plant: Object,
  },

  methods: {
    yesOrNo,
  },
}
</script>

<style scoped>
.details-header {
  font-weight: bold;
}
.shrink-column {
  white-space: nowrap;
  width: 1%;
}
.multiline-cell {
  white-space: pre-wrap;
}
</style>
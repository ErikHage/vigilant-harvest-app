<template>
  <fr-table>
    <tbody>
    <tr>
      <th class="details-header shrink-column">Indoors</th>
      <td>{{ yesOrNo(plant.sowing.indoor) }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Direct</th>
      <td>{{ yesOrNo(plant.sowing.direct) }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Germination Time</th>
      <td>{{ plant.sowing.germinationDaysRange }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Germination Temperature</th>
      <td>{{ plant.sowing.germinationTempRange }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Notes</th>
      <td class="multiline-cell">{{ plant.sowing.sowingNotes }}</td>
    </tr>
    </tbody>
  </fr-table>
</template>

<script>
import { FrTable } from "@feral-auth/vue-components";
import { yesOrNo } from '@/utils/display';

export default {
  name: "PlantSowingTab",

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
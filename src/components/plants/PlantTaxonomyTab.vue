<template>
  <fr-table>
    <tbody>
    <tr>
      <th class="details-header shrink-column">Family</th>
      <td>{{ plant.taxonomy.family }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Genus</th>
      <td>{{ plant.taxonomy.genus }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Species</th>
      <td>{{ plant.taxonomy.species }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Cultivar</th>
      <td>{{ plant.taxonomy.cultivar }}</td>
    </tr>
    </tbody>
  </fr-table>
</template>

<script>
import { FrTable } from "@feral-auth/vue-components";

export default {
  name: "PlantTaxonomyTab",

  components: {
    FrTable,
  },

  props: {
    plant: Object,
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
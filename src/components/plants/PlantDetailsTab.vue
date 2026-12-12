<template>
  <fr-table>
    <tbody>
    <tr>
      <th class="details-header shrink-column">Plant Id</th>
      <td>{{ plant.plantId }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Created At</th>
      <td>{{ createdAt }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Last Modified At</th>
      <td>{{ lastModifiedAt }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Lifespan Type</th>
      <td>{{ plant.lifespanType }}</td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Tags</th>
      <td>
        <fr-inline gap="small" wrap>
          <fr-chip v-for="tag in plant.tags" :key="tag" color="success" :label="tag"/>
        </fr-inline>
      </td>
    </tr>
    <tr>
      <th class="details-header shrink-column">Description</th>
      <td class="multiline-cell">{{ plant.description }}</td>
    </tr>
    </tbody>
  </fr-table>
</template>

<script>
import { FrChip, FrInline, FrTable } from "@feral-auth/vue-components";

export default {
  name: "PlantDetailsTab",

  components: {
    FrChip,
    FrInline,
    FrTable,
  },

  // the page shows its tabs only once the plant has loaded
  props: {
    plant: {
      type: Object,
      required: true,
    },
  },

  computed: {
    createdAt() {
      return new Date(this.plant.dateCreated).toLocaleString();
    },

    lastModifiedAt() {
      return new Date(this.plant.dateModified).toLocaleString();
    },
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

<template>
  <fr-stack>
    <fr-table height="50vh">
      <thead>
      <tr>
        <th>Name</th>
        <th>Length</th>
        <th>Width</th>
        <th>Type</th>
        <th>Active</th>
        <th>Actions</th>
      </tr>
      </thead>
      <tbody>
      <tr v-for="plot in filteredPlots" :key="plot.plotId">
        <td>{{ plot.friendlyName }}</td>
        <td>{{ plot.lengthInInches }}</td>
        <td>{{ plot.widthInInches }}</td>
        <td>{{ plot.plotType }}</td>
        <td>{{ plot.isActive ? 'Y' : 'N' }}</td>
        <td>
          <fr-icon-btn icon="mdi-pencil" :label="`Edit ${plot.friendlyName}`" size="small" @click="onEditClicked(plot)"/>
        </td>
      </tr>
      </tbody>
    </fr-table>
    <fr-text>{{ filteredPlots.length }} of {{ plots.length }} plots</fr-text>
  </fr-stack>
</template>

<script>
import { FrIconBtn, FrStack, FrTable, FrText } from "@feral-auth/vue-components";
import sorting from "@/utils/sorting";

export default {
  name: 'PlotsTable',

  components: { FrIconBtn, FrStack, FrTable, FrText },

  props: {
    plots: {
      type: Array,
    },
    searchFilter: {
      type: String,
    },
    onEditClicked: {
      type: Function,
      required: true,
    },
  },

  data() {
    return {};
  },

  computed: {
    filteredPlots() {
      let filteredPlots = this.plots;

      if (this.searchFilter && this.searchFilter.length > 0) {
        filteredPlots = filteredPlots.filter(
            plot => plot.friendlyName.toUpperCase().includes(this.searchFilter.toUpperCase()));
      }

      return [...filteredPlots].sort(sorting.sortByFriendlyName);
    }
  }
}
</script>

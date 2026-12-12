<template>
  <fr-stack>
    <fr-table height="50vh">
      <thead>
      <tr>
        <th>Name</th>
        <th>Plant</th>
        <th>Qty</th>
        <th>Plot</th>
        <th>Status</th>
        <th></th>
      </tr>
      </thead>
      <tbody>
      <tr v-for="planting in hydratedPlantings" :key="planting.plantingId">
        <td>{{ planting.name }}</td>
        <td>{{ planting.plantName }}</td>
        <td>{{ getCount(planting) }}</td>
        <td>{{ planting.plotName }}</td>
        <td>
          <fr-chip size="small" :color="getStatusColor(planting.currentStatus)" :label="planting.currentStatus"/>
        </td>
        <td>
          <fr-icon-btn icon="mdi-magnify" :label="`Open ${planting.name}`" @click="onViewClicked(planting)"/>
        </td>
      </tr>
      </tbody>
    </fr-table>
    <fr-text>{{ hydratedPlantings.length }} of {{ plantings.length }} plantings</fr-text>
  </fr-stack>
</template>

<script>
import { FrChip, FrIconBtn, FrStack, FrTable, FrText } from '@feral-auth/vue-components';
import plantingUtils from '@/utils/plantings'
import sorting from "@/utils/sorting";
import { matchesAny } from '@/utils/filtering';

const { plantingStatuses, } = plantingUtils;

export default {
  name: 'PlantingsTable',

  components: {
    FrChip,
    FrIconBtn,
    FrStack,
    FrTable,
    FrText,
  },

  props: {
    plotsMap: {
      type : Object,
    },
    plantsMap: {
      type: Object,
    },
    plantings: {
      type: Array,
    },
    filter: {
      type: String,
    },
    statusFilter: {
      type: String,
    },
    onViewClicked: {
      type: Function,
    },
    onEditClicked: {
      type: Function,
    },
  },

  data() {
    return {};
  },

  computed: {
    hydratedPlantings() {
      // a planting needn't have a plot, and its plant may not have loaded:
      // it's listed without the name it can't find
      if (this.plantings.length > 0) {
        let filteredPlantings = this.plantings
            .map(planting => {
              const plant = this.plantsMap[planting.plantId];
              const plot = this.plotsMap[planting.plotId];
              return {
                ...planting,
                plantName: plant?.friendlyName,
                plotName: plot?.friendlyName,
              };
            });

        if (this.filter) {
          filteredPlantings = filteredPlantings.filter(planting =>
              matchesAny(this.filter, planting.name, planting.plantName, planting.plotName));
        }

        if (this.statusFilter) {
          filteredPlantings = filteredPlantings.filter(planting => planting.currentStatus === this.statusFilter);
        }

        return filteredPlantings.sort(sorting.sortByPlantingName);
      }
      return [];
    },
  },

  methods: {
    getCount(planting) {
      if (planting.currentStatus === plantingStatuses.started) {
        return planting.numberSown;
      } else if (planting.currentStatus === plantingStatuses.planted) {
        return planting.numberTransplanted;
      }
    },

    getStatusColor(value) {
      return plantingUtils.plantingStatusTone(value);
    },
  },
}
</script>


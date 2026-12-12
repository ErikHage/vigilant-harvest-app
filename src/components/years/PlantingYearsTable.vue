<template>
  <fr-table height="50vh">
    <thead>
    <tr>
      <th>Year</th>
      <th>Target Planting Date</th>
      <th>Last Frost Date</th>
      <th></th>
    </tr>
    </thead>
    <tbody>
    <tr v-for="year in plantingYears" :key="year.plantingYear">
      <td>{{ year.plantingYear }}</td>
      <td>{{ formatDateString(year.targetPlantingDate) }}</td>
      <td>{{ formatDateString(year.lastFrostDate) }}</td>
      <td>
        <fr-icon-btn icon="mdi-magnify" :label="`Open ${year.plantingYear}`" @click="onViewClicked(year)"/>
      </td>
    </tr>
    </tbody>
  </fr-table>
</template>

<script>
import dayjs from "dayjs";
import { FrIconBtn, FrTable } from "@feral-auth/vue-components";


export default {
  name: 'PlantingYearsTable',

  components: {
    FrIconBtn,
    FrTable,
  },

  props: {
    plantingYears: {
      type: Array,
      default: () => [],
    },
    onViewClicked: {
      type: Function,
    },
  },

  methods: {
    formatDateString(dateString) {
      return dayjs(dateString).format('MMM D');
    },
  },
}
</script>

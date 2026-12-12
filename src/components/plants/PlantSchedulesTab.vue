<template>
  <fr-table>
    <thead>
    <tr>
      <th>Schedule</th>
      <th>Description</th>
    </tr>
    </thead>
    <tbody>
    <tr v-for="schedule in plant.activitySchedules" :key="schedule.activityScheduleId">
      <td>{{ schedule.name }}</td>
      <td>{{ schedule.description }}</td>
    </tr>
    <tr v-if="!plant.activitySchedules?.length">
      <td colspan="2"><fr-text variant="inherit" muted>No schedules</fr-text></td>
    </tr>
    </tbody>
  </fr-table>
</template>

<script>
import { FrTable, FrText } from "@feral-auth/vue-components";

export default {
  name: "PlantSchedulesTab",

  components: {
    FrTable,
    FrText,
  },

  props: {
    plant: Object,
  },
}
</script>

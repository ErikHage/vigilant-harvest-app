<template>
  <fr-table>
    <thead>
    <tr>
      <th></th>
      <!-- TODO add target planting date override, planned sow?, planned transplant? -->
      <th>Planting Name</th>
      <th>Plant Name</th>
      <th>{{ actionDayTitle }}</th>
      <th>Days Until</th>
      <th></th>
    </tr>
    </thead>

    <tbody>
    <tr v-for="item in items" :key="item.plantingId">
      <td>
        <fr-checkbox
            :model-value="selectedIds"
            :value="item.plantingId"
            :aria-label="`Select ${item.plantingName}`"
            @update:model-value="$emit('update:selectedIds', $event)"/>
      </td>
      <td>{{ item.plantingName }}</td>
      <td>{{ item.plantName }}</td>
      <td>
        {{ formatActionDate(item) }}
      </td>
      <td>
        <fr-text variant="inherit" :color="daysUntilActionColor(daysUntilAction(item))">
          {{ daysUntilAction(item) ?? '—' }}
        </fr-text>
      </td>
      <td>
        <fr-icon-btn icon="mdi-magnify" :label="`Open ${item.plantingName}`" @click="goToPlantingDetailsPage(item.plantingId)"/>
      </td>
    </tr>
    </tbody>
  </fr-table>
</template>

<script>
import { FrCheckbox, FrIconBtn, FrTable, FrText } from '@feral-auth/vue-components';
import { dayOfYearIn, daysFromToday } from '@/utils/dates';

export default {
  components: { FrCheckbox, FrIconBtn, FrTable, FrText },

  props: {
    items: {
      type: Array,
      required: true
    },
    year: {
      type: Number,
      required: true,
    },
    actionDayTitle: {
      type: String,
      default: 'Action Day',
    },
    // the ids of the plantings ticked
    selectedIds: {
      type: Array,
      default: () => [],
    },
  },

  emits: ['update:selectedIds'],

  methods: {
    formatActionDate(item) {
      if (!item.plannedActionDay) return '—';

      return dayOfYearIn(this.year, item.plannedActionDay).format('MMM D');
    },

    // From the user's today. The service's daysUntilAction counts from
    // today's number in its own year, so it's wrong when that isn't this one
    daysUntilAction(item) {
      if (!item.plannedActionDay) return null;

      return daysFromToday(dayOfYearIn(this.year, item.plannedActionDay));
    },

    daysUntilActionColor(days) {
      if (days == null) return 'grey';
      if (days <= 0) return 'danger';
      if (days <= 7) return 'warning';
      if (days <= 30) return 'primary';
      return 'success';
    },

    goToPlantingDetailsPage(plantingId) {
      this.$router.push({
        name: 'PlantingDetailsPage',
        params: {
          plantingId,
        },
      });
    }
  }
}
</script>

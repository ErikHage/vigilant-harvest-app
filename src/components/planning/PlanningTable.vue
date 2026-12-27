<template>
  <fr-table>
    <thead>
    <tr>
      <th></th>
      <!-- TODO add target planting date override, planned sow?, planned transplant? -->
      <th>Planting Name</th>
      <th>Plant Name</th>
      <th v-if="showStage">Stage</th>
      <th>{{ actionDayTitle }}</th>
      <th>Days Until</th>
      <th></th>
    </tr>
    </thead>

    <tbody v-for="group in groups" :key="group.label">
    <tr>
      <th :colspan="showStage ? 7 : 6" scope="rowgroup">
        <fr-inline gap="small" align="center">
          <fr-checkbox
              :model-value="selectedIn(group).length === group.items.length"
              :indeterminate="selectedIn(group).length > 0 && selectedIn(group).length < group.items.length"
              :aria-label="`Select all: ${group.label}`"
              @update:model-value="toggleGroup(group, $event)"/>
          <span>{{ group.label }} ({{ group.items.length }})</span>
        </fr-inline>
      </th>
    </tr>
    <tr v-for="item in group.items" :key="item.plantingId">
      <td>
        <fr-checkbox
            :model-value="selectedIds"
            :value="item.plantingId"
            :aria-label="`Select ${item.plantingName}`"
            @update:model-value="$emit('update:selectedIds', $event)"/>
      </td>
      <td>{{ item.plantingName }}</td>
      <td>{{ item.plantName }}</td>
      <td v-if="showStage">{{ stageOf(item) }}</td>
      <td>
        {{ formatActionDate(item) }}
      </td>
      <td>
        <fr-text variant="inherit" :color="daysUntilActionColor(daysUntilAction(item, year))">
          {{ daysUntilAction(item, year) ?? '—' }}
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
import { FrCheckbox, FrIconBtn, FrInline, FrTable, FrText } from '@feral-auth/vue-components';
import { dayOfYearIn } from '@/utils/dates';
import { daysUntilAction, groupByDue, stageOf } from '@/utils/planning';

export default {
  components: { FrCheckbox, FrIconBtn, FrInline, FrTable, FrText },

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
    // whether to say which are seedlings, and which are sown in place
    showStage: Boolean,
    // the ids of the plantings ticked
    selectedIds: {
      type: Array,
      default: () => [],
    },
  },

  emits: ['update:selectedIds'],

  computed: {
    groups() {
      return groupByDue(this.items, this.year);
    },
  },

  methods: {
    daysUntilAction,
    stageOf,

    selectedIn(group) {
      return group.items.filter(item => this.selectedIds.includes(item.plantingId));
    },

    // the plantings of the other groups stay as they are
    toggleGroup(group, selected) {
      const ids = group.items.map(item => item.plantingId);
      const others = this.selectedIds.filter(id => !ids.includes(id));
      const added = ids.filter(id => !this.selectedIds.includes(id));
      this.$emit('update:selectedIds', selected ? [...this.selectedIds, ...added] : others);
    },

    formatActionDate(item) {
      if (!item.plannedActionDay) return '—';

      return dayOfYearIn(this.year, item.plannedActionDay).format('MMM D');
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

<template>
  <!-- titled once the schedule is loaded: until then, the store's may be another's -->
  <fr-page :title="activitySchedule ? activitySchedule.name : null">
    <!-- outside the v-if, so a schedule that fails to load says so -->
    <load-errors :messages="[scheduleLoadError, activityTypesLoadError]"/>

    <fr-stack v-if="activitySchedule != null">
      <fr-card class="schedule-card">
        <fr-stack>
          <fr-inline justify="space-between" align="start">
            <div>
              <fr-text variant="overline" muted>Description</fr-text>
              <fr-text variant="body2" muted class="description">{{ activitySchedule.description }}</fr-text>
            </div>
            <edit-schedule-dialog
                :activity-schedule="activitySchedule"
                :on-submit="onUpdateActivitySchedule"/>
          </fr-inline>

          <fr-divider/>

          <div>
            <fr-text variant="overline" muted>Items</fr-text>
            <fr-text variant="body2" muted class="item-count">{{ activitySchedule.items.length }}</fr-text>
          </div>
        </fr-stack>
      </fr-card>

      <fr-card title="Schedule items" :heading-level="2">
        <template #header-end>
          <add-schedule-item-dialog
              :activity-types="activityTypes"
              :on-submit="onAddScheduleItem"/>
        </template>

        <fr-table>
          <thead>
          <tr>
            <th>Activity</th>
            <th>Recurrence</th>
            <th>Date(s)</th>
            <th>Notes</th>
            <th></th>
          </tr>
          </thead>
          <tbody>
          <tr v-if="activitySchedule.items.length === 0">
            <td colspan="5">
              <fr-text variant="inherit" align="center" muted>No items yet — add one to get started</fr-text>
            </td>
          </tr>
          <tr v-for="item in activitySchedule.items" :key="item.entryId">
            <td>
              <fr-text variant="inherit" as="p" weight="medium" class="activity">{{ item.activityType }}</fr-text>
              <fr-text v-if="item.subType" variant="caption" as="p" muted class="subtype">{{ item.subType }}</fr-text>
            </td>
            <td>
              <template v-if="item.recurrenceRule">
                <fr-text variant="inherit" as="p" class="rule-words">{{ toRRuleString(item.recurrenceRule) }}</fr-text>
                <fr-text variant="caption" as="p" muted class="rule"><code>{{ item.recurrenceRule }}</code></fr-text>
              </template>
              <fr-text v-else variant="inherit" muted>—</fr-text>
            </td>
            <td class="no-wrap">
              {{ getItemDateRange(item) }}
            </td>
            <td>
              <fr-text v-if="item.notes" variant="inherit">{{ item.notes }}</fr-text>
              <fr-text v-else variant="inherit" muted>—</fr-text>
            </td>
            <td class="no-wrap">
              <fr-inline gap="small" justify="end">
                <edit-schedule-item-dialog
                    :activity-types="activityTypes"
                    :schedule-item="item"
                    :on-submit="onUpdateActivityScheduleItem"/>
                <delete-schedule-item-dialog
                    :schedule-item="item"
                    :on-submit="onDeleteActivityScheduleItem"/>
              </fr-inline>
            </td>
          </tr>
          </tbody>
        </fr-table>
      </fr-card>
    </fr-stack>
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";
import {useActivitySchedulesStore} from "@/store";
import { RRule } from 'rrule';
import LoadErrors from "@/components/utils/LoadErrors.vue";
import {
  FrCard, FrDivider, FrInline, FrPage, FrStack, FrTable, FrText,
} from "@feral-auth/vue-components";
import AddScheduleItemDialog from "@/components/admin/schedules/AddScheduleItemDialog.vue";
import EditScheduleDialog from "@/components/admin/schedules/EditScheduleDialog.vue";
import EditScheduleItemDialog from "@/components/admin/schedules/EditScheduleItemDialog.vue";
import DeleteScheduleItemDialog from "@/components/admin/schedules/DeleteScheduleItemDialog.vue";
import scheduling from "@/utils/scheduling";

export default {
  name: "ActivityScheduleDetailsPage",

  components: {
    DeleteScheduleItemDialog,
    EditScheduleItemDialog,
    EditScheduleDialog,
    AddScheduleItemDialog,
    FrCard, FrDivider, FrInline, FrPage, FrStack, FrTable, FrText,
    LoadErrors,
  },

  computed: {
    ...mapState(useActivitySchedulesStore, {
      selectedActivitySchedule: 'selectedActivitySchedule',
      activityTypes: 'activityTypes',
      scheduleLoadError: 'scheduleLoadError',
      activityTypesLoadError: 'activityTypesLoadError',
    }),

    activityScheduleId() {
      return this.$route.params.activityScheduleId;
    },

    // the store holds the last schedule fetched, which is another until this
    // page's fetch returns, and for good if it fails
    activitySchedule() {
      const schedule = this.selectedActivitySchedule;
      return schedule?.activityScheduleId === this.activityScheduleId ? schedule : null;
    },

  },

  methods: {
    ...mapActions(useActivitySchedulesStore, [
      'getScheduleById',
      'updateSchedule',
      'fetchActivityTypes',
      'addScheduleItem',
      'updateScheduleItem',
      'deleteScheduleItem',
    ]),

    async refreshData() {
      await this.getScheduleById(this.activityScheduleId);
      await this.fetchActivityTypes();
    },

    getItemDateRange(item) {
      return scheduling.getFormattedDateRange(item.startDate, item.endDate);
    },

    async onUpdateActivitySchedule(schedule) {
      await this.updateSchedule(schedule);
    },

    async onAddScheduleItem(scheduleItem) {
      await this.addScheduleItem(this.activityScheduleId, scheduleItem);
      await this.refreshData();
    },

    // the dialog's item has no schedule id: it's this page's (backlog A30)
    async onUpdateActivityScheduleItem(scheduleItem) {
      await this.updateScheduleItem({ ...scheduleItem, activityScheduleId: this.activityScheduleId });
      await this.refreshData();
    },

    async onDeleteActivityScheduleItem(entryId) {
      await this.deleteScheduleItem(this.activityScheduleId, entryId);
      await this.refreshData();
    },

    toRRuleString(recurrenceRule) {
      return RRule.fromString(recurrenceRule).toText();
    },
  },

  mounted() {
    this.refreshData();
  }
}
</script>

<style scoped>
.no-wrap {
  white-space: nowrap;
}
</style>

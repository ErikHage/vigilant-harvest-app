<template>
  <fr-page v-if="schedules != null" title="Activity Schedules">
    <load-errors :messages="[schedulesLoadError]"/>

    <fr-card>
      <fr-stack>
        <fr-inline>
          <fr-text-field v-model="filter" icon="mdi-magnify" label="Filter schedules" clearable/>
          <create-schedule-dialog :on-submit="createActivitySchedule"/>
        </fr-inline>

        <fr-table>
          <thead>
          <tr>
            <th>Schedule Name</th>
            <th>Description</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="schedule in filteredSchedules" :key="schedule.activityScheduleId">
            <td>
              <fr-btn variant="text" class="schedule-name" @click="onClickScheduleDetails(schedule.activityScheduleId)">{{ schedule.name }}</fr-btn>
            </td>
            <td>{{ schedule.description }}</td>
          </tr>

          <tr v-if="filteredSchedules.length === 0">
            <td colspan="3"><fr-text variant="inherit" align="center" muted>No schedules found</fr-text></td>
          </tr>
          </tbody>
        </fr-table>
        <fr-text variant="body2" muted class="count">
          {{ filteredSchedules.length }} of {{ schedules.length }} activity schedules
        </fr-text>
      </fr-stack>
    </fr-card>
  </fr-page>
</template>

<script>
import LoadErrors from "@/components/utils/LoadErrors.vue";
import {
  FrBtn, FrCard, FrInline, FrPage, FrStack, FrTable, FrText, FrTextField,
} from "@feral-auth/vue-components";
import {mapActions, mapState} from "pinia";
import {useActivitySchedulesStore} from "@/store";
import CreateScheduleDialog from "@/components/admin/schedules/CreateScheduleDialog.vue";
import { matchesAny } from '@/utils/filtering';

export default {
  name: "ActivitySchedulesPage",

  components: {
    CreateScheduleDialog,
    FrBtn, FrCard, FrInline, FrPage, FrStack, FrTable, FrText, FrTextField,
    LoadErrors,
  },

  data() {
    return {
      filter: '',
    };
  },

  computed: {
    ...mapState(useActivitySchedulesStore, {
      schedules: 'schedules',
      schedulesLoadError: 'schedulesLoadError',
    }),

    filteredSchedules() {
      let result = this.schedules;
      if (this.filter) {
        // a description is optional
        result = result.filter(s => matchesAny(this.filter, s.name, s.description));
      }
      return [...result];
    }
  },

  methods: {
    ...mapActions(useActivitySchedulesStore, [
      'fetchSchedules',
      'createSchedule',
    ]),

    async createActivitySchedule(schedule) {
      await this.createSchedule(schedule);
      await this.refreshData();
    },

    async refreshData() {
      await this.fetchSchedules();
    },

    onClickScheduleDetails(activityScheduleId) {
      this.$router.push({
        name: 'ActivityScheduleDetailsPage',
        params: {
          activityScheduleId,
        },
      });
    },
  },

  mounted() {
    this.refreshData();
  },
}
</script>

<style scoped>
/* a long name wraps, as the link it replaced did, rather than squeezing the description:
   FrBtn keeps its label on one line */
.schedule-name {
  height: auto;
  min-height: 36px;
}

.schedule-name :deep(.v-btn__content) {
  white-space: normal;
  text-align: start;
}
</style>

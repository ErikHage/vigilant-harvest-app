<template>
  <fr-page :title="'Planting Plan - ' + plantingYear">
    <load-errors :messages="loadErrors"/>

    <fr-card v-if="planningDetails !== null">
      <fr-stack>
        <fr-inline justify="center" wrap>
          <fr-chip size="large" color="primary" :label="`Today: ${today.format('MMM D')}`"/>
          <fr-chip size="large" color="primary" :label="`Planting Day: ${formatDayOfYear(planningDetails.targetPlantingDay)}`"/>
          <fr-chip v-if="planningDetails.targetPlantingDay" size="large" :color="currentVsTargetColor" :label="countdown"/>
        </fr-inline>

        <!-- v-if: only the chosen tab's table is mounted -->
        <fr-tabs v-model="activeTab" :options="tabs" grow>
          <template #default="{ tab }">
            <planning-table
                v-if="tab === 'planning'"
                :items="planningDetails.toStart.plantings"
                :year="plantingYear"
                action-day-title="Sowing Day"
            />
            <planning-table
                v-else
                :items="planningDetails.toPlant.plantings"
                :year="plantingYear"
                action-day-title="Planting Day"
            />
          </template>
        </fr-tabs>
      </fr-stack>
    </fr-card>
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";
import {useCommonStore, usePlanningStore} from "@/store";

import LoadErrors from "@/components/utils/LoadErrors.vue";
import { FrCard, FrChip, FrInline, FrPage, FrStack, FrTabs } from "@feral-auth/vue-components";
import PlanningTable from "@/components/planning/PlanningTable.vue";
import dayjs from "dayjs";
import { dayOfYearIn, daysFromToday } from "@/utils/dates";

export default {
  name: "PlanningPage",

  components: {
    FrCard,
    FrChip,
    FrInline,
    FrPage,
    FrStack,
    FrTabs,
    LoadErrors,
    PlanningTable
  },

  data() {
    return {
      activeTab: 'planning',
      tabs: [
        { label: 'To Start', value: 'planning' },
        { label: 'To Plant', value: 'propagation' },
      ],
      // the user's own day, as the plan was asked for it; the service's
      // currentDay is today's number in this year, so not today in another
      today: dayjs(),
    };
  },

  computed: {
    ...mapState(useCommonStore, {
      plantingYear: 'plantingYear',
    }),

    ...mapState(usePlanningStore, {
      planningDetails: 'planningDetails',
    }),

    loadErrors() {
      return [
        usePlanningStore().planningDetailsLoadError,
      ];
    },

    dayDifference() {
      if (!this.planningDetails?.targetPlantingDay) {
        return 0;
      }
      return daysFromToday(dayOfYearIn(this.plantingYear, this.planningDetails.targetPlantingDay));
    },

    // It counted down below zero: "-3 days until planting!"
    countdown() {
      const days = this.dayDifference;
      const daysWord = count => (count === 1 ? '1 day' : `${count} days`);

      if (days > 0) {
        return `${daysWord(days)} until planting!`;
      }
      if (days === 0) {
        return 'Planting day is today!';
      }
      return `Planting day was ${daysWord(-days)} ago`;
    },

    currentVsTargetColor() {
      const diff = this.dayDifference

      if (diff <= 0) {
        return 'danger';
      }
      if (diff <= 7) {
        return 'warning';
      }
      if (diff <= 30) {
        return 'primary';
      }
      return 'success';
    },
  },

  methods: {
    ...mapActions(usePlanningStore, [
      'fetchPlanningDetailsByYear',
    ]),

    formatDayOfYear(dayOfYear) {
      if (!dayOfYear) return '—';

      return dayOfYearIn(this.plantingYear, dayOfYear).format('MMM D');
    },
  },

  mounted() {
    this.fetchPlanningDetailsByYear(this.plantingYear);
  }
}
</script>

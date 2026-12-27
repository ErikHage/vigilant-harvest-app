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
            <fr-stack>
              <fr-inline align="center" wrap>
                <fr-btn size="small" variant="tonal" :disabled="shownPlantings.length === 0" @click="toggleSelectAll">
                  {{ allSelected ? 'Deselect all' : 'Select all' }}
                </fr-btn>
                <fr-text variant="body2" muted>
                  {{ selectedPlantings.length }} of {{ shownPlantings.length }} selected
                </fr-text>
                <bulk-planting-action-dialog
                    :plantings="selectedPlantings"
                    :plots="plots"
                    :on-submit="performBulkAction"
                    @cancel="reloadAfterFailure"/>
              </fr-inline>
              <planning-table
                  v-model:selected-ids="selectedIds"
                  :items="shownPlantings"
                  :year="plantingYear"
                  :action-day-title="tab === 'planning' ? 'Sowing Day' : 'Planting Day'"
              />
            </fr-stack>
          </template>
        </fr-tabs>
      </fr-stack>
    </fr-card>
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";
import {useCommonStore, usePlanningStore, usePlantingsStore, usePlotsStore} from "@/store";

import LoadErrors from "@/components/utils/LoadErrors.vue";
import { FrBtn, FrCard, FrChip, FrInline, FrPage, FrStack, FrTabs, FrText } from "@feral-auth/vue-components";
import BulkPlantingActionDialog from "@/components/planning/BulkPlantingActionDialog.vue";
import PlanningTable from "@/components/planning/PlanningTable.vue";
import dayjs from "dayjs";
import { dayOfYearIn, daysFromToday } from "@/utils/dates";

export default {
  name: "PlanningPage",

  components: {
    BulkPlantingActionDialog,
    FrBtn,
    FrCard,
    FrChip,
    FrInline,
    FrPage,
    FrStack,
    FrTabs,
    FrText,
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
      // the plantings ticked in the tab shown
      selectedIds: [],
      // a bulk action failed, so the plan shown may be out of date
      bulkActionFailed: false,
    };
  },

  computed: {
    ...mapState(useCommonStore, {
      plantingYear: 'plantingYear',
    }),

    ...mapState(usePlanningStore, {
      planningDetails: 'planningDetails',
    }),

    ...mapState(usePlotsStore, {
      plots: 'plots',
    }),

    loadErrors() {
      return [
        usePlanningStore().planningDetailsLoadError,
        usePlotsStore().plotsLoadError,
      ];
    },

    shownPlantings() {
      const { toStart, toPlant } = this.planningDetails;
      return (this.activeTab === 'planning' ? toStart : toPlant).plantings;
    },

    // of those ticked, the ones still listed: a planting may leave the plan
    // when it's loaded again
    selectedPlantings() {
      return this.shownPlantings.filter(planting => this.selectedIds.includes(planting.plantingId));
    },

    allSelected() {
      return this.shownPlantings.length > 0 && this.selectedPlantings.length === this.shownPlantings.length;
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

    ...mapActions(usePlantingsStore, [
      'performBulkPlantingAction',
    ]),

    ...mapActions(usePlotsStore, [
      'fetchPlots',
    ]),

    toggleSelectAll() {
      this.selectedIds = this.allSelected ? [] : this.shownPlantings.map(planting => planting.plantingId);
    },

    // Rejects when it fails, so the dialog stays open and says why
    async performBulkAction(action, actionData, plantings) {
      this.bulkActionFailed = true;
      await this.performBulkPlantingAction(action, actionData, plantings);
      this.bulkActionFailed = false;
      this.selectedIds = [];
      await this.fetchPlanningDetailsByYear(this.plantingYear);
    },

    // A refusal means a planting changed elsewhere, and no answer may mean
    // this one was saved. The plan is loaded again once the dialog is left,
    // not under it
    async reloadAfterFailure() {
      if (this.bulkActionFailed) {
        this.bulkActionFailed = false;
        await this.fetchPlanningDetailsByYear(this.plantingYear);
      }
    },

    formatDayOfYear(dayOfYear) {
      if (!dayOfYear) return '—';

      return dayOfYearIn(this.plantingYear, dayOfYear).format('MMM D');
    },
  },

  watch: {
    // so that no action takes in a planting that isn't on show
    activeTab() {
      this.selectedIds = [];
    },
  },

  mounted() {
    this.fetchPlanningDetailsByYear(this.plantingYear);
    this.fetchPlots();
  }
}
</script>

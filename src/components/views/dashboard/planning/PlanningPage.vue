<template>
  <fr-page :title="'Planting Plan - ' + plantingYear">
    <load-errors :messages="loadErrors"/>

    <fr-card v-if="planningDetails !== null">
      <fr-stack>
        <fr-inline justify="center" wrap>
          <fr-chip size="large" color="primary" :label="`Today: ${today.format('MMM D')}`"/>
          <fr-chip size="large" color="primary" :label="`Last frost: ${formatDayOfYear(planningDetails.lastFrostDay)}`"/>
          <fr-chip size="large" color="primary" :label="`Planting Day: ${formatDayOfYear(planningDetails.targetPlantingDay)}`"/>
          <fr-chip v-if="planningDetails.targetPlantingDay" size="large" :color="currentVsTargetColor" :label="countdown"/>
        </fr-inline>

        <!-- v-if: only the chosen tab's table is mounted -->
        <fr-tabs v-model="activeTab" class="plan-tabs" :options="tabs" grow>
          <template #option="{ option }">
            <!-- on a phone the count goes under the name, or one tab hides the other -->
            <span>{{ option.label }} <span class="tab-count">{{ option.count }}</span></span>
          </template>
          <template #default="{ tab }">
            <fr-stack>
              <fr-inline class="plan-actions" align="end" wrap>
                <fr-text-field v-model="searchText" label="Search..." clearable/>
                <fr-btn @click="adding = true">Add planting</fr-btn>
                <!-- the timeline is only for looking at -->
                <template v-if="tab !== 'timeline'">
                  <fr-btn variant="tonal" :disabled="shownPlantings.length === 0" @click="toggleSelectAll">
                    {{ allSelected ? 'Deselect all' : 'Select all' }}
                  </fr-btn>
                  <bulk-planting-action-dialog
                      :plantings="selectedPlantings"
                      :plots="plots"
                      :year="plantingYear"
                      :planting-day="plantingDay"
                      :on-submit="performBulkAction"
                      @cancel="reloadAfterFailure"/>
                </template>
              </fr-inline>
              <!-- its line is kept while empty, so ticking the first planting
                   doesn't push the rows down from under the pointer -->
              <div v-if="tab !== 'timeline'" class="selected-count">
                <fr-text v-if="selectedPlantings.length > 0" variant="body2" muted>
                  {{ selectedPlantings.length }} of {{ shownPlantings.length }} selected
                </fr-text>
              </div>
              <fr-text v-if="searchText && shownPlantings.length === 0" muted>
                No plantings match "{{ searchText }}".
              </fr-text>
              <planning-timeline v-else-if="tab === 'timeline'" :plan="planningDetails" :items="shownPlantings" :year="plantingYear"/>
              <planning-table
                  v-else
                  v-model:selected-ids="selectedIds"
                  :items="shownPlantings"
                  :year="plantingYear"
                  :last-frost-day="planningDetails.lastFrostDay"
                  :action-day-title="tab === 'planning' ? 'Sowing Day' : 'Planting Day'"
                  :show-stage="tab === 'propagation'"
              />
            </fr-stack>
          </template>
        </fr-tabs>
      </fr-stack>
    </fr-card>

    <add-planting-dialog
        :show="adding"
        :plants="plants"
        :on-submit="addPlanting"
        :on-cancel="() => { adding = false; }"/>
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";
import {useCommonStore, usePlanningStore, usePlantingsStore, usePlantsStore, usePlotsStore} from "@/store";

import LoadErrors from "@/components/utils/LoadErrors.vue";
import { FrBtn, FrCard, FrChip, FrInline, FrPage, FrStack, FrTabs, FrText, FrTextField } from "@feral-auth/vue-components";
import AddPlantingDialog from "@/components/plantings/AddPlantingDialog.vue";
import BulkPlantingActionDialog from "@/components/planning/BulkPlantingActionDialog.vue";
import PlanningTable from "@/components/planning/PlanningTable.vue";
import PlanningTimeline from "@/components/planning/PlanningTimeline.vue";
import dayjs from "dayjs";
import { dayOfYearIn, daysFromToday, toLocalDate } from "@/utils/dates";
import { matchesAny } from "@/utils/filtering";
import { isOverdue } from "@/utils/planning";

export default {
  name: "PlanningPage",

  components: {
    AddPlantingDialog,
    BulkPlantingActionDialog,
    FrBtn,
    FrCard,
    FrChip,
    FrInline,
    FrPage,
    FrStack,
    FrTabs,
    FrText,
    FrTextField,
    LoadErrors,
    PlanningTable,
    PlanningTimeline,
  },

  data() {
    return {
      activeTab: 'planning',
      // the user's own day, as the plan was asked for it; the service's
      // currentDay is today's number in this year, so not today in another
      today: dayjs(),
      searchText: '',
      // the Add Planting dialog is open
      adding: false,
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

    ...mapState(usePlantsStore, {
      plants: 'plants',
    }),

    loadErrors() {
      return [
        usePlanningStore().planningDetailsLoadError,
        usePlotsStore().plotsLoadError,
        usePlantsStore().plantsLoadError,
      ];
    },

    // each with all it lists, whatever the search
    tabs() {
      const { toStart, toPlant } = this.planningDetails;
      const countOf = ({ plantings }) => {
        const overdue = plantings.filter(planting => isOverdue(planting, this.plantingYear)).length;
        return `(${plantings.length}${overdue > 0 ? `, ${overdue} overdue` : ''})`;
      };
      return [
        { label: 'To Start', count: countOf(toStart), value: 'planning' },
        { label: 'To Plant', count: countOf(toPlant), value: 'propagation' },
        { label: 'Timeline', value: 'timeline' },
      ];
    },

    // the tab's plantings that the search matches
    shownPlantings() {
      const { toStart, toPlant } = this.planningDetails;
      const plantings = {
        planning: toStart.plantings,
        propagation: toPlant.plantings,
        timeline: [...toStart.plantings, ...toPlant.plantings],
      }[this.activeTab];
      return this.searchText
          ? plantings.filter(({ plantingName, plantName }) => matchesAny(this.searchText, plantingName, plantName))
          : plantings;
    },

    // of those ticked, the ones on show: a planting may leave the plan when
    // it's loaded again, or be hidden by the search, which keeps it ticked
    selectedPlantings() {
      return this.shownPlantings.filter(planting => this.selectedIds.includes(planting.plantingId));
    },

    allSelected() {
      return this.shownPlantings.length > 0 && this.selectedPlantings.length === this.shownPlantings.length;
    },

    // the year's own, YYYY-MM-DD, for a planting with none
    plantingDay() {
      const { targetPlantingDay } = this.planningDetails;
      return targetPlantingDay ? toLocalDate(dayOfYearIn(this.plantingYear, targetPlantingDay)) : null;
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
      'createPlanting',
      'performBulkPlantingAction',
    ]),

    ...mapActions(usePlotsStore, [
      'fetchPlots',
    ]),

    ...mapActions(usePlantsStore, [
      'fetchPlants',
    ]),

    toggleSelectAll() {
      const shown = this.shownPlantings.map(planting => planting.plantingId);
      const others = this.selectedIds.filter(id => !shown.includes(id));
      this.selectedIds = this.allSelected ? others : [...others, ...shown];
    },

    // Rejects when it fails, so the dialog stays open and says why
    async performBulkAction(action, actionData, plantings) {
      this.bulkActionFailed = true;
      await this.performBulkPlantingAction(action, actionData, plantings);
      this.bulkActionFailed = false;
      const done = plantings.map(planting => planting.plantingId);
      this.selectedIds = this.selectedIds.filter(id => !done.includes(id));
      await this.fetchPlanningDetailsByYear(this.plantingYear);
    },

    // Rejects when it fails, so the dialog stays open and says why
    async addPlanting(planting) {
      await this.createPlanting({ ...planting, plantingYear: this.plantingYear });
      this.adding = false;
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
    this.fetchPlants();
  }
}
</script>

<style scoped>
.selected-count {
  min-height: 20px;
}

@media (max-width: 600px) {
  .tab-count {
    display: block;
    white-space: normal;
  }

  /* at the library's width for a tab, only two of the three fit */
  .plan-tabs :deep(.v-tab) {
    min-width: 0;
    padding: 0 6px;
  }
}
</style>

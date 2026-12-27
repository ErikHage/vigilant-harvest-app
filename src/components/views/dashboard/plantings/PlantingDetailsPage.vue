<template>
  <fr-page :title="title">
    <load-errors :messages="loadErrors"/>

    <!-- The id and status in the actions card's header: outside a card, FrPage lines them up
         with the title, not the cards, on a phone -->
    <fr-card :subtitle="planting?.plantingId" padding="small">
      <template #header-end>
        <fr-chip size="large" :color="statusColor" :label="planting?.currentStatus"/>
      </template>

      <fr-inline justify="space-between" align="center" wrap>
        <fr-inline gap="small" align="center" wrap>
          <comment-planting-action-dialog
              v-if="planting"
              :planting="planting"
              :on-submit="performAction"/>

          <start-planting-action-dialog
              v-if="planting && showAction('Start')"
              :planting="planting"
              :on-submit="performAction"/>

          <split-planting-action-dialog
              v-if="planting && showAction('Split') && planting.numberSown > 1"
              :planting="planting"
              :on-submit="performAction"/>

          <plant-planting-action-dialog
              v-if="planting && showAction('Plant')"
              :planting="planting"
              :plots="plots"
              :on-submit="performAction"/>

          <delete-planting-action-dialog
              v-if="planting && showAction('Delete')"
              :planting="planting"
              :on-submit="performAction"/>

          <retire-planting-action-dialog
              v-if="planting && showAction('Retire')"
              :planting="planting"
              :on-submit="performAction"/>
        </fr-inline>

        <fr-inline gap="small" align="center">
          <fr-toggle-switch v-model="enableEdit">
            <template #label>
              <fr-icon :icon="enableEdit ? 'mdi-lock-open' : 'mdi-lock'"/>
            </template>
          </fr-toggle-switch>

          <fr-btn
              color="warning"
              :disabled="!enableEdit || !isEdited || !keepsItsNumber"
              @click="handleUpdatePlanting">Update</fr-btn>
        </fr-inline>
      </fr-inline>
    </fr-card>

    <fr-card>
      <fr-tabs v-model="tab" :options="tabs" size="small" grow>
        <template #default="{ tab: shown }">
          <planting-details-tab
              v-if="shown === 'details'"
              :planting="plantingCopy"
              :plants="plants"
              :plots="plots"
              :enable-edit="enableEdit"/>

          <planting-history-tab
              v-else-if="shown === 'history'"
              :history="sortedHistory"/>

          <planting-harvests-tab
              v-else-if="shown === 'harvests'"
              :harvests="harvestsLoaded ? harvests : []"
              :years="harvestYears"
              :year="harvestYear"
              :loaded="harvestsLoaded"
              @update:year="chooseHarvestYear"/>
        </template>
      </fr-tabs>
    </fr-card>
  </fr-page>
</template>

<script>
import { mapActions, mapState } from "pinia";
import { useHarvestsStore, usePlantingsStore, usePlantsStore, usePlotsStore } from "@/store";
import plantingUtils from '@/utils/plantings';
import sorting from '@/utils/sorting';
import { toLocalDate } from '@/utils/dates';
import { isWholeNumber } from '@/utils/form-rules';

import {
  FrBtn, FrCard, FrChip, FrIcon, FrInline, FrPage, FrTabs, FrToggleSwitch,
} from "@feral-auth/vue-components";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import StartPlantingActionDialog from "@/components/plantings/StartPlantingActionDialog.vue";
import SplitPlantingActionDialog from "@/components/plantings/SplitPlantingActionDialog.vue";
import PlantPlantingActionDialog from "@/components/plantings/PlantPlantingActionDialog.vue";
import RetirePlantingActionDialog from "@/components/plantings/RetirePlantingActionDialog.vue";
import DeletePlantingActionDialog from "@/components/plantings/DeletePlantingActionDialog.vue";
import CommentPlantingActionDialog from "@/components/plantings/CommentPlantingActionDialog.vue";
import PlantingDetailsTab from "@/components/plantings/PlantingDetailsTab.vue";
import PlantingHistoryTab from "@/components/plantings/PlantingHistoryTab.vue";
import PlantingHarvestsTab from "@/components/plantings/PlantingHarvestsTab.vue";

const { plantingActions, plantingStatuses } = plantingUtils;

// The fields Update can send, as the service stores them, so a field put back
// as it was is no edit: a picked date is a Date, the service's a string
const EDITABLE_FIELDS = ['name', 'seedSource', 'lotNumber', 'plantId', 'plotId', 'leadTimeWeeks', 'numberSown',
  'numberTransplanted'];
const EDITABLE_DATES = ['targetPlantingDate', 'sowDate', 'transplantDate'];
const editableValues = planting => JSON.stringify([
  ...EDITABLE_FIELDS.map(field => planting[field] ?? null),
  ...EDITABLE_DATES.map(field => toLocalDate(planting[field]) ?? null),
]);

// The number Update sends, for the statuses that have one
const NUMBER_SENT = {
  [plantingStatuses.started]: 'numberSown',
  [plantingStatuses.planted]: 'numberTransplanted',
};

export default {
  name: "PlantingDetailsPage",

  components: {
    PlantingHarvestsTab,
    PlantingHistoryTab,
    PlantingDetailsTab,
    CommentPlantingActionDialog,
    DeletePlantingActionDialog,
    RetirePlantingActionDialog,
    PlantPlantingActionDialog,
    StartPlantingActionDialog,
    SplitPlantingActionDialog,
    LoadErrors,
    FrBtn,
    FrCard,
    FrChip,
    FrIcon,
    FrInline,
    FrPage,
    FrTabs,
    FrToggleSwitch,
  },

  data() {
    return {
      tab: 'details',
      tabs: [
        { label: 'Details', value: 'details' },
        { label: 'History', value: 'history' },
        { label: 'Harvests', value: 'harvests' },
      ],
      enableEdit: false,
      harvestYear: null,
      harvestsLoaded: false,
      actionMapping: {
        'CREATED': ['Start', 'Plant', 'Delete'],
        'STARTED': ['Plant', 'Split', 'Retire'],
        'PLANTED': ['Retire'],
        'RETIRED': [],
      },
      plantingCopy: {
        plantingId: null,
        plotId: null,
        plantId: null,
        currentPlantingYear: null,
        plantingYears: null,
        name: null,
        seedSource: null,
        lotNumber: null,
        targetPlantingDate: null,
        leadTimeWeeks: null,
        sowDate: null,
        sowType: null,
        numberSown: null,
        transplantDate: null,
        numberTransplanted: null,
      },
    };
  },

  computed: {
    ...mapState(usePlotsStore, {
      plots: 'plots',
      plotsById: 'plotsById',
    }),

    ...mapState(usePlantsStore, {
      plants: 'plants',
      plantsById: 'plantsById',
    }),

    ...mapState(useHarvestsStore, {
      harvests: 'harvests',
    }),

    ...mapState(usePlantingsStore, {
      plantingsById: 'plantingsById',
    }),

    plantingId() {
      return this.$route.params.plantingId;
    },

    planting() {
      return this.plantingsById ? this.plantingsById[this.plantingId] : null;
    },

    title() {
      return this.plantingCopy?.name ?? 'Planting Details';
    },

    // Update is offered only for an edit
    isEdited() {
      return this.planting != null && editableValues(this.plantingCopy) !== editableValues(this.planting);
    },

    // The service won't take a planting's number away. One from before a number
    // was needed may have none, or 0, and can still be edited with it as it is
    keepsItsNumber() {
      const field = NUMBER_SENT[this.plantingCopy.currentStatus];
      if (!field || !this.planting) {
        return true;
      }
      const number = this.plantingCopy[field];
      const none = value => (value === undefined || value === '' ? null : value);
      return isWholeNumber(number, 1) || none(number) === none(this.planting[field]);
    },

    statusColor() {
      return plantingUtils.plantingStatusTone(this.plantingCopy?.currentStatus);
    },

    // the service can send plantingYears empty, so the current year is one too
    harvestYears() {
      const planting = this.planting;
      if (!planting) {
        return [];
      }
      return [...new Set([planting.currentPlantingYear, ...(planting.plantingYears ?? [])])]
          .filter(year => year != null)
          .sort((a, b) => b - a);
    },

    sortedHistory() {
      // a copy: the history is the store's own array
      return [...(this.plantingCopy?.statusHistory ?? [])].sort(sorting.sortPlantingHistoryByDateCreated);
    },

    loadErrors() {
      return [
        usePlantingsStore().plantingLoadError,
        useHarvestsStore().harvestsLoadError,
        usePlotsStore().plotsLoadError,
        usePlantsStore().plantsLoadError,
      ];
    },
  },

  methods: {
    ...mapActions(usePlotsStore, [
      'fetchPlots',
    ]),

    ...mapActions(usePlantsStore, [
      'fetchPlants',
    ]),

    ...mapActions(useHarvestsStore, [
      'searchHarvests',
    ]),

    ...mapActions(usePlantingsStore, [
      'fetchPlantingById',
      'performPlantingAction',
      'updatePlanting',
    ]),

    toggleEditMode(enabled) {
      this.enableEdit = enabled;
    },

    async refreshData() {
      // for the names of its plot and plant: whatever led here may have loaded neither
      await Promise.all([this.fetchPlots(), this.fetchPlants()]);
      await this.fetchPlantingById(this.plantingId);

      const planting = this.plantingsById[this.plantingId];
      if (!planting) {
        // not found, or not loaded: the planting's load error says which
        return;
      }
      this.plantingCopy = {
        plantingId: planting.plantingId ?? undefined,
        plotId: planting.plotId ?? undefined,
        plantId: planting.plantId ?? undefined,
        currentPlantingYear: planting.currentPlantingYear ?? undefined,
        plantingYears: planting.plantingYears ?? undefined,
        name: planting.name ?? undefined,
        seedSource: planting.seedSource ?? undefined,
        lotNumber: planting.lotNumber ?? undefined,
        targetPlantingDate: planting.targetPlantingDate ?? undefined,
        leadTimeWeeks: planting.leadTimeWeeks ?? undefined,
        sowDate: planting.sowDate ?? undefined,
        sowType: planting.sowType ?? undefined,
        numberSown: planting.numberSown ?? undefined,
        transplantDate: planting.transplantDate ?? undefined,
        numberTransplanted: planting.numberTransplanted ?? undefined,
        statusHistory: planting.statusHistory ?? [],
        currentStatus: planting.currentStatus,
        dateCreated: planting.dateCreated,
        dateModified: planting.dateModified,
      };

      // the year chosen stays chosen, while the planting is still in it
      if (!this.harvestYears.includes(this.harvestYear)) {
        this.harvestYear = planting.currentPlantingYear;
      }
      await this.loadHarvests();
    },

    async chooseHarvestYear(year) {
      this.harvestYear = year;
      await this.loadHarvests();
    },

    // The harvests field is shared with the Review Harvests page, which
    // searches again whenever it opens. It's emptied first, so a failed search
    // shows nothing, and the store's load error says why, rather than whatever was
    // there before
    async loadHarvests() {
      this.harvestsLoaded = false;
      useHarvestsStore().$patch({ harvests: [] });
      await this.searchHarvests(this.harvestYear, { plantingId: this.plantingId });
      this.harvestsLoaded = true;
    },

    showAction(actionName) {
      return this.actionMapping[this.plantingCopy.currentStatus]?.includes(actionName) ?? false;
    },

    async performAction(action, actionData) {
      await this.performPlantingAction(this.plantingId, action, actionData);

      if (action === plantingActions.delete || action === plantingActions.split) {
        this.$router.push({
          name: 'PlantingsPage',
        });
      } else {
        await this.refreshData();
      }
    },

    async handleUpdatePlanting() {
      let requestBody = {};

      switch (this.plantingCopy.currentStatus) {
        case plantingStatuses.created:
          requestBody = {
            name: this.plantingCopy.name,
            seedSource: this.plantingCopy.seedSource,
            lotNumber: this.plantingCopy.lotNumber,
            plantId: this.plantingCopy.plantId,
            targetPlantingDate: toLocalDate(this.plantingCopy.targetPlantingDate),
            leadTimeWeeks: this.plantingCopy.leadTimeWeeks,
          };
          break;
        case plantingStatuses.started:
          requestBody = {
            name: this.plantingCopy.name,
            seedSource: this.plantingCopy.seedSource,
            lotNumber: this.plantingCopy.lotNumber,
            sowDate: toLocalDate(this.plantingCopy.sowDate),
            numberSown: this.plantingCopy.numberSown,
            targetPlantingDate: toLocalDate(this.plantingCopy.targetPlantingDate),
          };
          break;
        case plantingStatuses.planted:
          requestBody = {
            name: this.plantingCopy.name,
            seedSource: this.plantingCopy.seedSource,
            lotNumber: this.plantingCopy.lotNumber,
            plotId: this.plantingCopy.plotId,
            transplantDate: toLocalDate(this.plantingCopy.transplantDate),
            numberTransplanted: this.plantingCopy.numberTransplanted,
          };
          break;
        case plantingStatuses.retired:
          requestBody = {
            name: this.plantingCopy.name,
            seedSource: this.plantingCopy.seedSource,
            lotNumber: this.plantingCopy.lotNumber,
          };
          break;
      }

      try {
        await this.updatePlanting(this.plantingId, requestBody);
      } catch {
        // still unlocked, with the edits, to fix and save again; the store's toast says why
        return;
      }

      this.toggleEditMode(false);
      await this.refreshData();
    },
  },

  mounted() {
    this.refreshData();
  },
}
</script>

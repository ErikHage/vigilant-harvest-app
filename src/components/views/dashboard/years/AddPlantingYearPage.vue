<template>
  <fr-page title="Add Planting Year">
    <load-errors :messages="loadErrors"/>

    <!-- a quarter and three quarters, as before, stacking on a narrow screen -->
    <fr-grid :weights="[1, 3]" :min-item-width="240">
      <fr-card title="New year">
        <fr-stack>
          <fr-text-field
              :model-value="newPlantingYear.previousPlantingYear ?? ''"
              label="Previous Planting Year"
              readonly/>
          <fr-text-field
              :model-value="newPlantingYear.plantingYear ?? ''"
              label="New Planting Year"
              readonly/>
          <date-picker-dialog-activator
              :on-submit="setLastFrostDateValue"
              :date="newPlantingYear.lastFrostDate"
              title="Set Last Frost Date"
          >
            <!-- on a click in the field's control: under a frozen test clock, Vue drops an outer
                 listener's events. A v-text-field still: FrTextField has no click (gap list) -->
            <template v-slot:activator="{ open }">
              <v-text-field
                  @click:control="open"
                  @keydown.enter="open"
                  :model-value="formattedLastFrostDate"
                  class="date-field"
                  label="Last Frost Date"
                  prepend-inner-icon="mdi-calendar"
                  placeholder="Not set"
                  persistent-placeholder
                  variant="solo"
                  density="compact"
                  hide-details
                  readonly/>
            </template>
          </date-picker-dialog-activator>
          <date-picker-dialog-activator
              :on-submit="setTargetPlantingDateValue"
              :date="newPlantingYear.targetPlantingDate"
              title="Set Target Planting Date"
          >
            <!-- on a click in the field's control: under a frozen test clock, Vue drops an outer
                 listener's events. A v-text-field still: FrTextField has no click (gap list) -->
            <template v-slot:activator="{ open }">
              <v-text-field
                  @click:control="open"
                  @keydown.enter="open"
                  :model-value="formattedTargetPlantingDate"
                  class="date-field"
                  label="Target Planting Date"
                  prepend-inner-icon="mdi-calendar"
                  placeholder="Not set"
                  persistent-placeholder
                  variant="solo"
                  density="compact"
                  hide-details
                  readonly/>
            </template>
          </date-picker-dialog-activator>
        </fr-stack>
      </fr-card>

      <fr-card title="Plantings to carry forward (planted)" class="carry-card">
        <fr-stack>
          <fr-inline>
            <fr-btn
                size="small"
                variant="tonal"
                :disabled="plantingsToCarryForward.length === 0"
                @click="toggleSelectAll"
            >
              {{ allSelected ? 'Deselect all' : 'Select all' }}
            </fr-btn>
            <fr-text variant="body2" muted>
              {{ selectedPlantingIds.length }} of {{ plantingsToCarryForward.length }} selected
            </fr-text>
          </fr-inline>
          <fr-table>
            <thead>
            <tr>
              <th></th>
              <th>Planting</th>
              <th>Plant</th>
              <th>Lifespan</th>
              <th>Status</th>
            </tr>
            </thead>
            <tbody>
            <tr v-if="plantingsToCarryForward.length === 0">
              <td colspan="5"><fr-text variant="inherit" muted>{{ nothingToCarryForward }}</fr-text></td>
            </tr>
            <tr v-for="planting in plantingsToCarryForward" :key="planting.plantingId">
              <td>
                <fr-checkbox
                    v-model="selectedPlantingIds"
                    :value="planting.plantingId"
                    :aria-label="'Carry forward ' + planting.name"/>
              </td>
              <td>
                <fr-btn variant="text" @click="onClickPlanting(planting.plantingId)">
                  {{ planting.name }}
                </fr-btn>
              </td>
              <td><fr-text variant="inherit" muted>{{ planting.plantName }}</fr-text></td>
              <td><fr-text variant="inherit" muted>{{ planting.plantLifespanType }}</fr-text></td>
              <td>
                <fr-chip size="small" :color="statusTone(planting.currentStatus)" :label="planting.currentStatus"/>
              </td>
            </tr>
            </tbody>
          </fr-table>
        </fr-stack>
      </fr-card>
    </fr-grid>

    <fr-inline justify="end" class="create-row">
      <fr-btn color="success" :disabled="!canCreate" @click="onCreate">Create New Planting Year</fr-btn>
    </fr-inline>

    <no-carry-forward-dialog
        :show="showNoCarryForwardDialog"
        :planting-year="newPlantingYear.plantingYear"
        :on-cancel="onCancelNoCarryForward"
        :on-confirm="onConfirmNoCarryForward"
    />
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";
import {usePlantingsStore, usePlantingYearsStore, usePlantsStore} from "@/store";
import {
  FrBtn, FrCard, FrCheckbox, FrChip, FrGrid, FrInline, FrPage, FrStack, FrTable, FrText, FrTextField,
} from "@feral-auth/vue-components";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import DatePickerDialogActivator from "@/components/utils/DatePickerDialogActivator.vue";
import NoCarryForwardDialog from "@/components/years/NoCarryForwardDialog.vue";
import dayjs from "dayjs";
import plantingUtils from "@/utils/plantings";
import { toLocalDate } from '@/utils/dates';
import { isChosen } from '@/utils/form-rules';

export default {
  name: "AddPlantingYearPage",
  components: {
    DatePickerDialogActivator, LoadErrors, NoCarryForwardDialog,
    FrBtn, FrCard, FrCheckbox, FrChip, FrGrid, FrInline, FrPage, FrStack, FrTable, FrText, FrTextField,
  },

  data() {
    return {
      // proposed once the years have loaded
      newPlantingYear: {
        previousPlantingYear: null,
        plantingYear: null,
        lastFrostDate: null,
        targetPlantingDate: null,
      },
      // the previous year's, kept here so the store's list, the chosen
      // year's, is left alone
      plantings: [],
      // none at first: the user chooses what to carry
      selectedPlantingIds: [],
      showNoCarryForwardDialog: false,
    };
  },

  computed: {
    // what the service requires: both dates, and a year, which isn't proposed
    // until the years load
    canCreate() {
      return isChosen(this.newPlantingYear.plantingYear) &&
          isChosen(this.newPlantingYear.lastFrostDate) && isChosen(this.newPlantingYear.targetPlantingDate);
    },

    ...mapState(usePlantingYearsStore, {
      plantingYears: 'plantingYears',
    }),

    ...mapState(usePlantsStore, {
      plantsById: 'plantsById',
    }),

    // the plantings and plants carried forward load here too
    loadErrors() {
      return [
        usePlantingYearsStore().plantingYearsLoadError,
        usePlantingsStore().yearPlantingsLoadError,
        usePlantsStore().plantsLoadError,
      ];
    },

    // empty until picked, so the field shows its "Not set" placeholder
    formattedLastFrostDate() {
      return this.newPlantingYear?.lastFrostDate ?
          dayjs(this.newPlantingYear.lastFrostDate).format('YYYY-MM-DD') :
          '';
    },

    formattedTargetPlantingDate() {
      return this.newPlantingYear?.targetPlantingDate ?
          dayjs(this.newPlantingYear.targetPlantingDate).format('YYYY-MM-DD') :
          '';
    },

    nothingToCarryForward() {
      return this.newPlantingYear.previousPlantingYear === null ?
          'No previous year to carry forward from' :
          `Nothing planted in ${this.newPlantingYear.previousPlantingYear}`;
    },

    // what may be carried forward: the planted ones
    plantingsToCarryForward() {
      return this.plantings.filter(planting => planting.currentStatus === "PLANTED")
          .map(planting => ({
            ...planting,
            plantName: this.plantsById[planting.plantId]?.friendlyName ?? '',
            plantLifespanType: this.plantsById[planting.plantId]?.lifespanType ?? '',
          }));
    },

    allSelected() {
      return this.plantingsToCarryForward.length > 0 &&
          this.selectedPlantingIds.length === this.plantingsToCarryForward.length;
    },
  },

  methods: {
    ...mapActions(usePlantingYearsStore, [
      'addPlantingYear',
      'fetchPlantingYears',
    ]),

    ...mapActions(usePlantingsStore, [
      'plantingsOfYear',
    ]),

    ...mapActions(usePlantsStore, [
      'fetchPlants',
    ]),

    // The year after the latest, carrying forward from it. Years more than one
    // past the calendar's don't count: a year added far ahead, by mistake,
    // would otherwise set every proposal after it. With none, this calendar
    // year, carrying nothing forward
    proposeYears() {
      const nextCalendarYear = new Date().getFullYear() + 1;
      const years = this.plantingYears
          .map(year => year.plantingYear)
          .filter(year => year <= nextCalendarYear);

      if (years.length === 0) {
        this.newPlantingYear.plantingYear = nextCalendarYear - 1;
        return;
      }

      const latest = Math.max(...years);
      this.newPlantingYear.previousPlantingYear = latest;
      this.newPlantingYear.plantingYear = latest + 1;
    },

    statusTone(value) {
      return plantingUtils.plantingStatusTone(value);
    },

    setLastFrostDateValue(date) {
      this.newPlantingYear.lastFrostDate = date;
    },

    setTargetPlantingDateValue(date) {
      this.newPlantingYear.targetPlantingDate = date;
    },

    onClickPlanting(plantingId) {
      this.$router.push({
        name: 'PlantingDetailsPage',
        params: {
          plantingId,
        },
      });
    },

    toggleSelectAll() {
      this.selectedPlantingIds = this.allSelected
          ? []
          : this.plantingsToCarryForward.map(planting => planting.plantingId);
    },

    // Carrying nothing forward from a year that exists is rare, and a perennial
    // retired by mistake would leave the list empty, so it is confirmed even then
    onCreate() {
      if (this.newPlantingYear.previousPlantingYear !== null && this.selectedPlantingIds.length === 0) {
        this.showNoCarryForwardDialog = true;
        return;
      }
      return this.onSubmit();
    },

    onCancelNoCarryForward() {
      this.showNoCarryForwardDialog = false;
    },

    async onConfirmNoCarryForward() {
      this.showNoCarryForwardDialog = false;
      await this.onSubmit();
    },

    async onSubmit() {
      // with no previous year, both are left out: nothing is carried
      const { previousPlantingYear, ...newPlantingYear } = this.newPlantingYear;

      try {
        await this.addPlantingYear({
          ...newPlantingYear,
          ...(previousPlantingYear === null ? {} : {
            previousPlantingYear,
            carryForwardPlantingIds: this.selectedPlantingIds,
          }),
          lastFrostDate: toLocalDate(this.newPlantingYear.lastFrostDate),
          targetPlantingDate: toLocalDate(this.newPlantingYear.targetPlantingDate),
        });
        this.$router.push({
          name: 'PlantingYearsPage',
        });
      } catch {
        // don't go back, error should show
      }
    }
  },

  async mounted() {
    // nothing is proposed if the years don't load: the store's load error shows,
    // and Create stays off
    if (await this.fetchPlantingYears()) {
      this.proposeYears();
    }
    if (this.newPlantingYear.previousPlantingYear !== null) {
      this.plantings = await this.plantingsOfYear(this.newPlantingYear.previousPlantingYear);
    }
    await this.fetchPlants();
  },
}
</script>

<style scoped>
.date-field :deep(input) {
  cursor: pointer;
}

.create-row {
  margin-top: 16px;
}

/* the long title wraps on a phone, as before: FrCard's would end in an ellipsis */
.carry-card :deep(.v-card-title) {
  white-space: normal;
}
</style>

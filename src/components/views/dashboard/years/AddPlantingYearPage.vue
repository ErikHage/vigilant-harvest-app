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
          <fr-date-field
              v-model="newPlantingYear.lastFrostDate"
              id="last-frost-date"
              label="Last Frost Date"
              placeholder="Not set"/>
          <fr-date-field
              v-model="newPlantingYear.targetPlantingDate"
              id="year-target-planting-date"
              label="Target Planting Date"
              placeholder="Not set"/>
        </fr-stack>
      </fr-card>

      <!-- the maps first: last year's layout is usually kept, so they are checked at first -->
      <fr-stack>
        <fr-card title="Maps to copy" wrap-title class="maps-to-copy">
          <fr-stack>
            <fr-inline>
              <fr-btn
                  size="small"
                  variant="tonal"
                  class="toggle-all-maps"
                  :disabled="mapsToCopy.length === 0"
                  @click="toggleSelectAllMaps"
              >
                {{ allMapsSelected ? 'Deselect all' : 'Select all' }}
              </fr-btn>
              <fr-text variant="body2" muted class="maps-selected-count">
                {{ selectedMapIds.length }} of {{ mapsToCopy.length }} selected
              </fr-text>
            </fr-inline>
            <fr-table>
              <thead>
              <tr>
                <th></th>
                <th>Map</th>
                <th>Size</th>
              </tr>
              </thead>
              <tbody>
              <tr v-if="mapsToCopy.length === 0">
                <td colspan="3"><fr-text variant="inherit" muted class="no-maps-to-copy">{{ nothingToCopy }}</fr-text></td>
              </tr>
              <tr v-for="map in mapsToCopy" :key="map.mapId">
                <td>
                  <fr-checkbox
                      v-model="selectedMapIds"
                      :value="map.mapId"
                      :aria-label="'Copy ' + map.name"/>
                </td>
                <td>{{ map.name }}</td>
                <td><fr-text variant="inherit" muted>{{ sizeOf(map) }}</fr-text></td>
              </tr>
              </tbody>
            </fr-table>
          </fr-stack>
        </fr-card>

        <fr-card title="Plantings to carry forward (planted)" wrap-title class="plantings-to-carry">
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
      </fr-stack>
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
import {useCommonStore, useMapsStore, usePlantingsStore, usePlantingYearsStore, usePlantsStore} from "@/store";
import {
  FrBtn, FrCard, FrCheckbox, FrChip, FrDateField, FrGrid, FrInline, FrPage, FrStack, FrTable, FrText, FrTextField,
} from "@feral-auth/vue-components";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import NoCarryForwardDialog from "@/components/years/NoCarryForwardDialog.vue";
import plantingUtils from "@/utils/plantings";
import { formatSize } from "@/utils/display";
import { isChosen } from '@/utils/form-rules';

export default {
  name: "AddPlantingYearPage",
  components: {
    LoadErrors, NoCarryForwardDialog,
    FrBtn, FrCard, FrCheckbox, FrChip, FrDateField, FrGrid, FrInline, FrPage, FrStack, FrTable, FrText, FrTextField,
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
      // the previous year's maps, which may be copied into the new year
      mapsToCopy: [],
      // every map at first, once they load: keeping last year's layout is
      // the usual case, and starting fresh the exception
      selectedMapIds: [],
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
        useMapsStore().yearMapsLoadError,
      ];
    },

    nothingToCopy() {
      return this.newPlantingYear.previousPlantingYear === null ?
          'No previous year to copy from' :
          `No maps in ${this.newPlantingYear.previousPlantingYear}`;
    },

    allMapsSelected() {
      return this.mapsToCopy.length > 0 && this.selectedMapIds.length === this.mapsToCopy.length;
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
    ...mapActions(useCommonStore, {
      refreshYearsToChooseFrom: 'fetchPlantingYears',
    }),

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

    ...mapActions(useMapsStore, [
      'mapsOfYear',
    ]),

    sizeOf(map) {
      return formatSize(map.lengthInInches, map.widthInInches);
    },

    toggleSelectAllMaps() {
      this.selectedMapIds = this.allMapsSelected ? [] : this.mapsToCopy.map(map => map.mapId);
    },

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
      // with no previous year, the lists are left out: nothing is carried or copied
      const { previousPlantingYear, ...newPlantingYear } = this.newPlantingYear;

      try {
        await this.addPlantingYear({
          ...newPlantingYear,
          ...(previousPlantingYear === null ? {} : {
            previousPlantingYear,
            carryForwardPlantingIds: this.selectedPlantingIds,
            copyMapIds: this.selectedMapIds,
          }),
        });
        // so the dashboard offers the new one. It never rejects, and the page
        // it goes to doesn't need it
        this.refreshYearsToChooseFrom();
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
      const previousYear = this.newPlantingYear.previousPlantingYear;
      const [plantings, maps] = await Promise.all([this.plantingsOfYear(previousYear), this.mapsOfYear(previousYear)]);
      this.plantings = plantings;
      this.mapsToCopy = [...maps].sort((a, b) => a.name.localeCompare(b.name));
      this.selectedMapIds = this.mapsToCopy.map(map => map.mapId);
    }
    await this.fetchPlants();
  },
}
</script>

<style scoped>
.create-row {
  margin-top: 16px;
}
</style>

<template>
  <fr-page title="Review Harvests">
    <load-errors :messages="loadErrors"/>

    <!-- the harvests wait for the load, so nothing shows from a year left in the store -->
    <fr-diary
        v-model="selectedDay"
        fill
        :records="loaded ? hydratedHarvests : []"
        :date-of="harvest => harvest.harvestDate"
    >
      <template #actions="{ records }">
        <fr-btn
            size="small"
            color="warning"
            icon="mdi-pencil"
            @click="showEditHarvestsDialog(records)">Edit</fr-btn>
      </template>

      <template #day="{ records }">
        <fr-stack gap="small">
          <div
              v-for="plantGroup in byPlant(records)"
              :key="plantGroup.plantName"
              class="chip-row"
          >
            <fr-inline class="plant-toggle" align="center" @click="toggleExpanded(plantGroup.plantName)">
              <fr-inline gap="small" wrap>
                <fr-chip
                    v-for="total in plantGroup.totalsByType"
                    :key="total.harvestTypeId"
                    :color="getQuantityColor(total.quantity)"
                    class="fixed-width-chip vivid"
                    size="small"
                    :label="formatQuantity(total.quantity, total.harvestType)"/>
              </fr-inline>

              <fr-text weight="medium" class="plant-name">{{ plantGroup.plantName }}</fr-text>

              <fr-icon :icon="expandedPlants.includes(plantGroup.plantName) ? 'mdi-chevron-up' : 'mdi-chevron-down'"/>
            </fr-inline>

            <fr-stack
                v-if="expandedPlants.includes(plantGroup.plantName)"
                gap="small"
                class="breakdown"
            >
              <fr-text
                  v-for="harvest in plantGroup.harvests"
                  :key="harvest.harvestId"
                  variant="body2"
                  muted
                  class="breakdown-row"
              >
                • {{ harvest.plantingName }} – {{ formatQuantity(harvest.quantity, harvest.harvestType) }}
              </fr-text>
            </fr-stack>
          </div>
        </fr-stack>
      </template>

      <template #empty>
        <fr-text v-if="loaded" muted>No harvests in {{ plantingYear }}.</fr-text>
      </template>
    </fr-diary>

    <edit-harvests-dialog
        :show="editHarvestsDialog"
        :harvests="selectedHarvests"
        :harvest-types="harvestTypes"
        :error-message="editHarvestsErrorMessage"
        :on-submit="updateHarvests"
        :on-cancel="onCloseEditHarvestsDialog"
    />
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";

import {useCommonStore, useHarvestsStore, usePlantingsStore, usePlantsStore} from "@/store";
import {
  FrBtn, FrChip, FrDiary, FrIcon, FrInline, FrPage, FrStack, FrText,
} from "@feral-auth/vue-components";
import EditHarvestsDialog from "@/components/harvests/EditHarvestsDialog.vue";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import harvestUtils from "@/utils/harvest-utils";

export default {
  name: 'HarvestsPage',

  components: {
    FrBtn,
    FrChip,
    FrDiary,
    FrIcon,
    FrInline,
    FrPage,
    FrStack,
    FrText,
    EditHarvestsDialog,
    LoadErrors,
  },

  data: () => ({
    editHarvestsDialog: false,
    editHarvestsErrorMessage: '',
    selectedHarvests: [],
    selectedDay: null,
    expandedPlants: [],
    loaded: false,
  }),

  computed: {
    ...mapState(useCommonStore, {
      plantingYear: 'plantingYear',
    }),

    ...mapState(usePlantsStore, {
      plantsById: 'plantsById',
      harvestTypes: 'harvestTypes',
    }),

    ...mapState(usePlantingsStore, {
      plantingsById: 'plantingsById',
    }),

    ...mapState(useHarvestsStore, {
      harvests: 'harvests',
    }),

    loadErrors() {
      return [
        useHarvestsStore().harvestsLoadError,
        usePlantingsStore().plantingsLoadError,
        usePlantsStore().plantsLoadError,
        usePlantsStore().harvestTypesLoadError,
      ];
    },

    // a planting or plant that didn't load: the harvest shows without
    // its name, and the store's load error says why
    hydratedHarvests() {
      return this.harvests.map(harvest => {
        const planting = this.plantingsById[harvest.plantingId];
        const plant = this.plantsById[planting?.plantId];
        return {
          ...harvest,
          plantName: plant?.friendlyName ?? '',
          plantingName: planting?.name ?? '',
        };
      });
    },
  },

  methods: {
    ...mapActions(usePlantsStore, [
      'fetchPlants',
      'fetchHarvestTypes',
    ]),

    ...mapActions(usePlantingsStore, [
      'fetchPlantingsByYear',
    ]),

    ...mapActions(useHarvestsStore, [
      'deleteHarvest',
      'searchHarvests',
      'upsertHarvests',
    ]),

    async refreshData() {
      await this.fetchPlants();
      await this.fetchHarvestTypes();
      await this.searchHarvests(this.plantingYear);
      await this.fetchPlantingsByYear(this.plantingYear);
      this.loaded = true;
    },

    // A day's harvests by plant, by name. A plant can hold harvests of more
    // than one type, and pounds cannot be added to count, so each type is
    // totalled apart, largest first
    byPlant(harvests) {
      const grouped = {};

      for (const harvest of harvests) {
        const group = grouped[harvest.plantName] ??= {
          plantName: harvest.plantName,
          totalsByType: {},
          harvests: [],
        };

        const total = group.totalsByType[harvest.harvestTypeId] ??= {
          harvestTypeId: harvest.harvestTypeId,
          harvestType: harvest.harvestType,
          quantity: 0,
        };
        total.quantity = harvestUtils.addQuantities(total.quantity, harvest.quantity);

        group.harvests.push(harvest);
      }

      return Object.values(grouped)
          .map(group => ({
            ...group,
            totalsByType: Object.values(group.totalsByType).sort(harvestUtils.sortByQuantityDescending),
          }))
          .sort((a, b) => a.plantName.localeCompare(b.plantName));
    },

    showEditHarvestsDialog(harvests) {
      this.editHarvestsErrorMessage = '';
      this.selectedHarvests = [...harvests];
      this.editHarvestsDialog = true;
    },

    // Deletes those removed, then saves the rest. A delete of one already
    // gone is answered 200, so trying again after a failure is safe
    async updateHarvests(harvests, removedIds = []) {
      try {
        for (const harvestId of removedIds) {
          await this.deleteHarvest(harvestId);
        }
      } catch {
        this.editHarvestsErrorMessage = 'error deleting harvest';
        return;
      }

      const payload = harvests.map(harvest => ({
        harvestId: harvest.harvestId,
        plantingYear: this.plantingYear,
        plantingId: harvest.plantingId,
        quantity: harvest.quantity,
        harvestDate: harvest.harvestDate,
        harvestTypeId: harvest.harvestTypeId,
      }));

      try {
        if (payload.length > 0) {
          await this.upsertHarvests(payload);
        }
      } catch (err) {
        // keep the dialog open so the entries survive a rejected harvest type id
        this.editHarvestsErrorMessage = harvestUtils.upsertErrorMessage(err, 'error updating harvests');
        return;
      }

      // retyping can absorb a row into another harvest, so an id we sent may no longer exist.
      // refetch rather than reconciling against the response. The timeline stays on the day,
      // or goes to the newest when the day has no harvests left
      this.onCloseEditHarvestsDialog();
      await this.refreshData();
    },

    onCloseEditHarvestsDialog() {
      this.editHarvestsErrorMessage = '';
      this.selectedHarvests = [];
      this.editHarvestsDialog = false;
    },

    formatQuantity(quantity, harvestType) {
      return harvestUtils.formatQuantity(quantity, harvestType);
    },

    // A scale from cool to hot, in the library's hues: FrChip takes no hex. It was #4575b4,
    // #91bfdb, #ffffbf, #fdae61 and #d73027
    getQuantityColor(quantity) {
      if (quantity <= 1) return "blue";
      if (quantity <= 5) return "cyan";
      if (quantity <= 10) return "amber";
      if (quantity <= 20) return "orange";
      return "red";
    },

    toggleExpanded(plantName) {
      if (this.expandedPlants.includes(plantName)) {
        this.expandedPlants = this.expandedPlants.filter(name => name !== plantName);
      } else {
        this.expandedPlants.push(plantName);
      }
    },
  },

  async mounted() {
    await this.refreshData();
  }
}
</script>

<style scoped>
.plant-toggle {
  cursor: pointer;
}

.fixed-width-chip {
  min-width: 45px;
  justify-content: center;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

/* The library pales a hue chip's text, and the tint drawn from it, toward the theme's text
   colour. These keep the hue itself, as the Overview's chips do */
.fr-chip.vivid:is(.text-blue, .text-cyan, .text-amber, .text-orange, .text-red) {
  color: var(--fr-hue);
}

.breakdown {
  margin-top: 8px;
  margin-left: 54px;
}
</style>

<template>
  <fr-card :title="hydratedPlot.friendlyName" :heading-level="2">
    <fr-text v-if="displayedPlantings.length === 0" align="center">No active plantings</fr-text>

    <div v-else class="plantings-grid">
      <template v-for="(planting, index) in displayedPlantings" :key="planting.plantingId">
        <!-- a retired planting keeps the library's paler green -->
        <fr-chip class="leaf-chip" :class="{ vivid: !isRetired(planting) }" color="green">
          {{ planting.numberTransplanted }}
          <fr-icon icon="mdi-leaf" class="ml-1"/>
        </fr-chip>

        <div class="planting-names">
          <fr-text
              class="clickable"
              variant="body2"
              color="primary"
              weight="medium"
              truncate
              :title="planting.name"
              @click="onClickPlanting(planting.plantingId)">{{ planting.name }}</fr-text>
          <!-- a plant that didn't load: the planting shows without it -->
          <fr-text
              v-if="planting.plant"
              as="p"
              variant="caption"
              class="clickable"
              muted
              truncate
              :title="planting.plant.friendlyName"
              @click="onClickPlant(planting.plant.plantId)">{{ planting.plant.friendlyName }}</fr-text>
        </div>

        <div class="harvest-chips">
          <template v-if="planting.harvestQuantities.length > 0">
            <fr-chip
                v-for="harvestQuantity in planting.harvestQuantities"
                :key="harvestQuantity.harvestTypeId"
                class="vivid"
                size="small"
                :color="isRetired(planting) ? 'red' : 'amber'">
              {{ formatQuantity(harvestQuantity.quantity, harvestQuantity.harvestType) }}
              <fr-icon icon="mdi-basket-fill" class="ml-1"/>
            </fr-chip>
          </template>

          <fr-chip v-else :class="{ vivid: isRetired(planting) }" size="small" :color="isRetired(planting) ? 'red' : 'grey'">
            <fr-icon icon="mdi-basket"/>
          </fr-chip>
        </div>

        <fr-divider v-if="index < displayedPlantings.length - 1" class="planting-divider"/>
      </template>
    </div>
  </fr-card>
</template>

<script>
import { FrCard, FrChip, FrDivider, FrIcon, FrText } from "@feral-auth/vue-components";
import harvestUtils from "@/utils/harvest-utils";

export default {
  name: 'HarvestSummary',

  components: { FrCard, FrChip, FrDivider, FrIcon, FrText },

  props: {
    hydratedPlot: {
      type: Object,
      required: true,
    },
    showRetired: {
      type: Boolean,
      default: false,
    },
  },

  computed: {
    displayedPlantings() {
      if (this.showRetired) {
        return this.hydratedPlot.plantings;
      }
      return this.hydratedPlot.plantings.filter(planting => !this.isRetired(planting));
    }
  },

  methods: {
    isRetired(planting) {
      return planting.currentStatus === 'RETIRED';
    },

    formatQuantity(quantity, harvestType) {
      return harvestUtils.formatQuantity(quantity, harvestType);
    },

    onClickPlanting(plantingId) {
      this.$router.push({
        name: 'PlantingDetailsPage',
        params: {
          plantingId,
        },
      });
    },

    onClickPlant(plantId) {
      this.$router.push({
        name: 'PlantDetailsPage',
        params: {
          plantId,
        },
      });
    }
  },
}
</script>

<style scoped>
/* one grid for the whole card, so every planting row shares the same column edges */
.plantings-grid {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  column-gap: 12px;
  row-gap: 8px;
  align-items: center;
}

/* minmax(0, 1fr) above plus this lets the cell shrink so the names can truncate */
.planting-names {
  min-width: 0;
}

.harvest-chips {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
}

/* stretching the chips to fill their auto-sized track lines the icons up in a column */
.leaf-chip,
.harvest-chips .fr-chip {
  justify-content: flex-end;
  font-variant-numeric: tabular-nums;
}

/* The library pales a hue chip's text, and the tint drawn from it, toward the theme's text
   colour. These keep the hue itself, as the Vuetify chips were */
.fr-chip.vivid:is(.text-red, .text-amber, .text-green) {
  color: var(--fr-hue);
}

.planting-divider {
  grid-column: 1 / -1;
}

.clickable {
  cursor: pointer;
  transition: color 0.2s;
}

.clickable:hover {
  color: #1976D2; /* Vuetify primary color */
  text-decoration: underline;
}
</style>

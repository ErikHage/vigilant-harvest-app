<template>
  <!-- titled once the year is loaded: until then, the store's may be another's -->
  <fr-page :title="plantingYear ? `Planting Year ${plantingYear.plantingYear}` : null">
    <load-errors :messages="loadErrors"/>

    <fr-stack v-if="plantingYear">
      <!-- side by side, as before, stacking on a narrow screen -->
      <fr-grid :max-columns="2" :min-item-width="360">
        <fr-card title="Last Frost Date" :heading-level="2">
          <fr-text variant="h5" as="p" class="date">{{ formatDateString(plantingYear.lastFrostDate) }}</fr-text>
        </fr-card>
        <fr-card title="Target Planting Date" :heading-level="2">
          <fr-text variant="h5" as="p" class="date">{{ formatDateString(plantingYear.targetPlantingDate) }}</fr-text>
        </fr-card>
      </fr-grid>

      <fr-card title="Planting Status" :heading-level="2">
        <fr-list>
          <fr-list-item v-for="item in statusItems" :key="item.label" :title="item.label" class="status-row">
            <template #prepend>
              <fr-avatar :color="item.color" size="8"/>
            </template>
            <template #append>
              <fr-text variant="h5" as="span" :color="item.color" class="count">{{ item.value }}</fr-text>
            </template>
          </fr-list-item>
        </fr-list>
      </fr-card>
    </fr-stack>
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";
import {usePlantingsStore, usePlantingYearsStore} from "@/store";
import dayjs from "dayjs";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import {
  FrAvatar, FrCard, FrGrid, FrList, FrListItem, FrPage, FrStack, FrText,
} from "@feral-auth/vue-components";

export default {
  name: "PlantingYearDetailsPage",

  components: {
    LoadErrors,
    FrAvatar, FrCard, FrGrid, FrList, FrListItem, FrPage, FrStack, FrText,
  },

  computed: {
    loadErrors() {
      return [
        usePlantingYearsStore().plantingYearLoadError,
        usePlantingsStore().yearPlantingsLoadError,
      ];
    },

    ...mapState(usePlantingYearsStore, {
      storedPlantingYear: 'plantingYear',
    }),

    // the store holds the last year fetched, which is another until this
    // page's fetch returns, and for good if it fails
    plantingYear() {
      return String(this.storedPlantingYear?.plantingYear) === this.year ? this.storedPlantingYear : null;
    },

    year() {
      return this.$route.params.year;
    },

    plantingsCounts() {
      return this.plantings.reduce((acc, { currentStatus }) => {
        acc[currentStatus] = (acc[currentStatus] ?? 0) + 1
        return acc
      }, {})
    },

    statusItems() {
      return [
        {
          label: 'Created Plantings',
          value: this.plantingsCounts["CREATED"] ?? 0,
          color: 'blue'
        },
        {
          label: 'Started Plantings',
          value: this.plantingsCounts["STARTED"] ?? 0,
          color: 'orange'
        },
        {
          label: 'Planted Plantings',
          value: this.plantingsCounts["PLANTED"] ?? 0,
          color: 'green'
        },
        {
          label: 'Retired Plantings',
          value: this.plantingsCounts["RETIRED"] ?? 0,
          color: 'grey'
        }
      ];
    }
  },

  methods: {
    ...mapActions(usePlantingYearsStore, [
      'fetchPlantingYear',
    ]),

    ...mapActions(usePlantingsStore, [
      'plantingsOfYear',
    ]),

    formatDateString(dateString) {
      return dayjs(dateString).format('MMM D');
    },
  },

  data() {
    return {
      // this year's, counted here: the plantings store's list is the chosen
      // year's, which the other pages show (backlog B20)
      plantings: [],
    };
  },

  async mounted() {
    this.fetchPlantingYear(this.year);
    this.plantings = await this.plantingsOfYear(this.year);
  }
}
</script>

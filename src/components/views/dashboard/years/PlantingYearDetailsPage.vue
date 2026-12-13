<template>
  <!-- titled once the year is loaded: until then, the store's may be another's -->
  <fr-page :title="plantingYear ? `Planting Year ${plantingYear.plantingYear}` : null">
    <load-errors :messages="loadErrors"/>

    <fr-stack v-if="plantingYear">
      <!-- each card only as wide as it needs; they wrap onto a line each on a phone -->
      <fr-inline wrap align="start">
        <fr-card title="Key Dates" :heading-level="2" class="summary-card">
          <dl class="key-dates">
            <fr-text as="dt" variant="overline" muted>Last frost</fr-text>
            <fr-text as="dd" class="date last-frost">{{ formatDateString(plantingYear.lastFrostDate) }}</fr-text>
            <fr-text as="dt" variant="overline" muted>Target planting</fr-text>
            <fr-text as="dd" class="date target-planting">{{ formatDateString(plantingYear.targetPlantingDate) }}</fr-text>
          </dl>
        </fr-card>

        <fr-card title="Planting Status" :heading-level="2" class="summary-card">
          <fr-list>
            <fr-list-item v-for="item in statusItems" :key="item.label" :title="item.label" class="status-row">
              <template #prepend>
                <fr-avatar :color="item.color" size="8"/>
              </template>
              <template #append>
                <fr-text variant="h6" as="span" :color="item.color" class="count">{{ item.value }}</fr-text>
              </template>
            </fr-list-item>
          </fr-list>
        </fr-card>
      </fr-inline>
    </fr-stack>
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";
import {usePlantingsStore, usePlantingYearsStore} from "@/store";
import dayjs from "dayjs";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import {
  FrAvatar, FrCard, FrInline, FrList, FrListItem, FrPage, FrStack, FrText,
} from "@feral-auth/vue-components";

export default {
  name: "PlantingYearDetailsPage",

  components: {
    LoadErrors,
    FrAvatar, FrCard, FrInline, FrList, FrListItem, FrPage, FrStack, FrText,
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
          label: 'Created',
          value: this.plantingsCounts["CREATED"] ?? 0,
          color: 'blue'
        },
        {
          label: 'Started',
          value: this.plantingsCounts["STARTED"] ?? 0,
          color: 'orange'
        },
        {
          label: 'Planted',
          value: this.plantingsCounts["PLANTED"] ?? 0,
          color: 'green'
        },
        {
          label: 'Retired',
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

<style scoped>
.summary-card {
  min-width: 260px;
}

/* on a phone, each card has a line of its own: fill it */
@media (max-width: 599px) {
  .summary-card {
    flex: 1 1 100%;
  }
}

/* each label beside its date */
.key-dates {
  display: grid;
  grid-template-columns: auto auto;
  align-items: baseline;
  column-gap: 24px;
  row-gap: 8px;
  margin: 0;
}

.key-dates dd {
  margin: 0;
}
</style>

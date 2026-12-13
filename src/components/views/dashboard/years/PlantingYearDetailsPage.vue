<template>
  <!-- titled once the year is loaded: until then, the store's may be another's -->
  <fr-page :title="plantingYear ? `Planting Year ${plantingYear.plantingYear}` : null">
    <load-errors :messages="loadErrors"/>

    <!-- the two summaries stacked, as wide as the wider one, and the table beside them;
         all three in one column on a narrow screen -->
    <div v-if="plantingYear" class="year-layout">
      <fr-stack class="summaries">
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
      </fr-stack>

      <fr-card title="Carried Forward" :heading-level="2" class="carried-card">
        <fr-table>
          <thead>
          <tr>
            <th>Planting</th>
            <th class="fit">Status</th>
            <th class="fit">Since</th>
          </tr>
          </thead>
          <tbody>
          <tr v-if="carriedForward.length === 0">
            <td colspan="3">
              <fr-text variant="inherit" muted class="none-carried">
                Nothing was carried forward into {{ plantingYear.plantingYear }}.
              </fr-text>
            </td>
          </tr>
          <tr v-for="planting in carriedForward" :key="planting.plantingId" class="carried-row">
            <td>
              <fr-btn variant="text" class="planting-name" @click="openPlanting(planting.plantingId)">
                {{ planting.name }}
              </fr-btn>
            </td>
            <td class="fit">
              <fr-chip size="small" :color="statusTone(planting.currentStatus)" :label="planting.currentStatus"/>
            </td>
            <td class="fit"><fr-text variant="inherit" class="since">{{ planting.since }}</fr-text></td>
          </tr>
          </tbody>
        </fr-table>
      </fr-card>
    </div>
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";
import {usePlantingsStore, usePlantingYearsStore} from "@/store";
import dayjs from "dayjs";
import plantingUtils from "@/utils/plantings";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import {
  FrAvatar, FrBtn, FrCard, FrChip, FrList, FrListItem, FrPage, FrStack, FrTable, FrText,
} from "@feral-auth/vue-components";

export default {
  name: "PlantingYearDetailsPage",

  components: {
    LoadErrors,
    FrAvatar, FrBtn, FrCard, FrChip, FrList, FrListItem, FrPage, FrStack, FrTable, FrText,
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

    // the year's plantings that belong to an earlier year too: carrying one
    // forward adds the new year to its years. The service keeps no year it
    // came from, so each shows the first it was in. A split copies its
    // source's years, so shows here too
    carriedForward() {
      const year = Number(this.year);
      return this.plantings
          .map(planting => ({ ...planting, since: Math.min(...(planting.plantingYears ?? [year])) }))
          .filter(planting => planting.since < year)
          .sort((a, b) => a.since - b.since || a.name.localeCompare(b.name));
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

    statusTone(status) {
      return plantingUtils.plantingStatusTone(status);
    },

    openPlanting(plantingId) {
      this.$router.push({ name: 'PlantingDetailsPage', params: { plantingId } });
    },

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
.year-layout {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 12px; /* FrStack's, between the summaries */
}

.summary-card {
  min-width: 260px;
}

/* too narrow for the table beside the summaries: one column, each card full width */
@media (max-width: 959px) {
  .year-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 599px) {
  /* half the cells' padding, so the three columns fit */
  .carried-card :deep(th),
  .carried-card :deep(td) {
    padding: 0 8px;
  }
}

/* a long name wraps rather than pushing the other columns off a phone:
   FrBtn keeps its label on one line */
.planting-name {
  height: auto;
  min-height: 36px;
}

.planting-name :deep(.v-btn__content) {
  white-space: normal;
  text-align: start;
}

/* status and year as narrow as they read, so a phone fits all three columns */
.fit {
  width: 1%;
  white-space: nowrap;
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

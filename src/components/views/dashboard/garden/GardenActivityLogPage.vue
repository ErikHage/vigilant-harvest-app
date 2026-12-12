<template>
  <fr-page title="Activity Log">
    <template #actions>
      <add-activity-log-entry-dialog
          :activity-types="activityTypes"
          :on-submit="handleNewEntry"
          :on-cancel="() => {}"
      />
    </template>

    <load-errors :messages="[activityLogEntriesLoadError]"/>

    <fr-select
        v-model="activityTypeFilter"
        :options="activityTypes"
        option-label="name"
        label="Activity"
        class="activity-filter"
        :width="240"
        return-object
        clearable
    />

    <fr-diary
        v-model="selectedDay"
        fill
        :records="filteredActivityLogEntries"
        :date-of="entry => entry.entryDate"
    >
      <template #day="{ records }">
        <div
            v-for="(entry, index) in byTime(records)"
            :key="entry.entryId"
            class="activity-entry"
        >
          <fr-inline>
            <fr-chip class="activity-type" size="small" color="green" variant="filled" :label="entry.activityType"/>
            <fr-text v-if="entry.subType" as="span" weight="bold" class="activity-subtype">{{ entry.subType }}</fr-text>
          </fr-inline>
          <fr-text v-if="entry.comments" class="activity-comments">{{ entry.comments }}</fr-text>
          <fr-divider v-if="index < records.length - 1" class="entry-divider"/>
        </div>
      </template>

      <template #empty>
        <fr-text>No activities logged in {{ plantingYear }}.</fr-text>
      </template>
    </fr-diary>
  </fr-page>
</template>

<script>
import dayjs from 'dayjs';
import {mapActions, mapState} from "pinia";

import {useActivityLogStore, useCommonStore} from "@/store";
import { FrChip, FrDiary, FrDivider, FrInline, FrPage, FrSelect, FrText } from "@feral-auth/vue-components";
import AddActivityLogEntryDialog from "@/components/views/dashboard/garden/AddActivityLogEntryDialog.vue";
import LoadErrors from "@/components/utils/LoadErrors.vue";

// An entry's type matches a filter whatever its case: older entries were
// logged as "Fertilize", newer ones as "FERTILIZE"
const ofType = (entry, activityType) => entry.activityType.toUpperCase() === activityType.name;

export default {
  name: "GardenActivityLogPage",

  components: {
    AddActivityLogEntryDialog,
    LoadErrors,
    FrChip,
    FrDiary,
    FrDivider,
    FrInline,
    FrPage,
    FrSelect,
    FrText,
  },

  data() {
    return {
      activityTypeFilter: null,
      selectedDay: null,
    };
  },

  computed: {
    ...mapState(useCommonStore, {
      plantingYear: 'plantingYear',
    }),

    ...mapState(useActivityLogStore, {
      activityTypes: 'activityTypes',
      activityLogEntries: 'activityLogEntries',
      activityLogEntriesLoadError: 'activityLogEntriesLoadError',
    }),

    filteredActivityLogEntries() {
      if (this.activityTypeFilter) {
        return this.activityLogEntries.filter(entry => ofType(entry, this.activityTypeFilter));
      }

      return this.activityLogEntries;
    }
  },

  methods: {
    ...mapActions(useActivityLogStore, [
      'upsertActivityLogEntry',
      'fetchActivityLogEntriesByYear',
    ]),

    async refreshData() {
      await this.fetchActivityLogEntriesByYear(this.plantingYear);
    },

    // The day's entries by their time, then as recorded: the service sends
    // them in no set order. entryDate is local, YYYY-MM-DDTHH:mm:ss, so sorts
    // as text
    byTime(entries) {
      return [...entries].sort((a, b) =>
          a.entryDate.localeCompare(b.entryDate) || a.dateCreated.localeCompare(b.dateCreated));
    },

    // Goes to the new entry's day, clearing a filter that would hide it
    async handleNewEntry(entry) {
      await this.upsertActivityLogEntry({
        plantingYear: this.plantingYear,
        ...entry,
      });
      await this.refreshData();
      if (this.activityTypeFilter && !ofType(entry, this.activityTypeFilter)) {
        this.activityTypeFilter = null;
      }
      this.selectedDay = dayjs(entry.entryDate).format('YYYY-MM-DD');
    }
  },

  async mounted() {
    await this.refreshData();
  }
}
</script>

<style scoped>
.activity-filter {
  margin-bottom: 16px;
}

.entry-divider {
  margin: 16px 0;
}

.activity-comments {
  margin-top: 6px;
  white-space: pre-wrap;
}
</style>

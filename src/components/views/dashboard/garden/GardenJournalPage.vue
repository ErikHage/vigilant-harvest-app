<template>
  <v-container fluid>
    <v-row>
      <v-col cols="12">
        <fr-page-title title="Garden Journal">
          <template #actions>
            <add-journal-entry-dialog
                :on-submit="handleNewEntry"
                :on-cancel="() => {}"
            />
          </template>
        </fr-page-title>
        <load-errors :messages="[journalEntriesLoadError]"/>
      </v-col>
    </v-row>

    <fr-diary
        v-model="selectedDay"
        fill
        :records="journalEntries"
        :date-of="entry => entry.entryDate"
    >
      <template #day="{ records }">
        <div
            v-for="(entry, index) in byTime(records)"
            :key="index"
            class="journal-entry respect-formatting"
        >
          <p>{{ entry.entry }}</p>
          <v-divider class="my-4" v-if="index < records.length - 1" />
        </div>
      </template>

      <template #empty>
        <p>No entry selected.</p>
      </template>
    </fr-diary>
  </v-container>
</template>

<script>
import dayjs from 'dayjs';
import {mapActions, mapState} from "pinia";

import {useCommonStore, useJournalStore} from "@/store";
import { FrDiary, FrPageTitle } from "@feral-auth/vue-components";
import AddJournalEntryDialog from "@/components/views/dashboard/garden/AddJournalEntryDialog.vue";
import LoadErrors from "@/components/utils/LoadErrors.vue";

export default {
  name: "GardenJournalPage",

  components: {
    AddJournalEntryDialog,
    LoadErrors,
    FrDiary,
    FrPageTitle,
  },

  data() {
    return {
      selectedDay: null,
    };
  },

  computed: {
    ...mapState(useCommonStore, {
      plantingYear: 'plantingYear',
    }),

    ...mapState(useJournalStore, {
      journalEntries: 'journalEntries',
      journalEntriesLoadError: 'journalEntriesLoadError',
    }),
  },

  methods: {
    ...mapActions(useJournalStore, [
      'upsertJournalEntry',
      'fetchJournalEntriesByYear',
    ]),

    async refreshData() {
      await this.fetchJournalEntriesByYear(this.plantingYear);
    },

    // The day's entries by their time, then as recorded: the service sends
    // them in no set order. entryDate is local, YYYY-MM-DDTHH:mm:ss, so sorts
    // as text
    byTime(entries) {
      return [...entries].sort((a, b) =>
          a.entryDate.localeCompare(b.entryDate) || a.dateCreated.localeCompare(b.dateCreated));
    },

    async handleNewEntry(entry) {
      await this.upsertJournalEntry({
        plantingYear: this.plantingYear,
        ...entry,
      });
      await this.refreshData();
      this.selectedDay = dayjs(entry.entryDate).format('YYYY-MM-DD');
    }
  },

  async mounted() {
    await this.refreshData();
  }
}
</script>

<style scoped>
.journal-entry {
  margin-bottom: 20px;
}

.respect-formatting {
  white-space: pre-wrap;
}
</style>

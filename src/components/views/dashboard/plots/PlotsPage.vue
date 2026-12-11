<template>
  <fr-page title="Manage Plots">
    <load-errors :messages="loadErrors"/>

    <fr-card>
      <fr-stack>
        <!-- end: the buttons line up with the field, under its label -->
        <fr-inline align="end">
          <fr-text-field v-model="searchFilter" label="Search..." clearable/>
          <fr-btn @click="openDialog()">Add</fr-btn>
          <fr-btn color="warning" @click="refreshData">Refresh</fr-btn>
        </fr-inline>

        <plots-table
            :plots="plots"
            :search-filter="searchFilter"
            :on-edit-clicked="openDialog"
        />
      </fr-stack>
    </fr-card>

    <upsert-plot-dialog
        :show="dialog"
        :plot="selectedPlot"
        :on-submit="savePlot"
        :on-cancel="closeDialog"
    />
  </fr-page>
</template>

<script>

import {mapActions, mapState} from "pinia";
import {usePlotsStore} from "@/store";
import { FrBtn, FrCard, FrInline, FrPage, FrStack, FrTextField } from "@feral-auth/vue-components";
import PlotsTable from "@/components/plots/PlotsTable.vue";
import UpsertPlotDialog from "@/components/plots/UpsertPlotDialog.vue";
import LoadErrors from "@/components/utils/LoadErrors.vue";

export default {
  name: 'PlotsPage',

  components: {
    UpsertPlotDialog,
    PlotsTable,
    FrBtn,
    FrCard,
    FrInline,
    FrPage,
    FrStack,
    FrTextField,
    LoadErrors,
  },

  data: () => ({
    dialog: false,
    selectedPlot: null,
    searchFilter: null,
  }),

  computed: {
    ...mapState(usePlotsStore, {
      plots: 'plots',
    }),

    loadErrors() {
      return [
        usePlotsStore().plotsLoadError,
      ];
    },
  },

  methods: {
    ...mapActions(usePlotsStore, [
      'upsertPlot',
      'fetchPlots',
    ]),

    async refreshData() {
      await this.fetchPlots();
    },

    openDialog(plot) {
      if (plot !== undefined) {
        this.selectedPlot = plot;
      } else {
        this.selectedPlot = null;
      }
      this.dialog = true;
    },

    closeDialog() {
      this.dialog = false;
      this.selectedPlot = null;
    },

    async savePlot(plot) {
      await this.upsertPlot(plot);
      this.closeDialog();
      await this.refreshData();
    }
  },

  mounted() {
    this.refreshData();
  }
}
</script>

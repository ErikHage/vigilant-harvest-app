<template>
  <fr-page title="Maps">
    <template #actions>
      <span class="map-count text-medium-emphasis text-body-medium">
        {{ shownCount }} of {{ maps.length }} maps
      </span>
    </template>

    <fr-fade-in>
      <!-- The store says error, which FrAlert calls danger -->
      <fr-alert v-if="alert.isVisible" :color="alert.type === 'error' ? 'danger' : alert.type" :text="alert.message" class="mb-4"/>
    </fr-fade-in>

    <fr-card padding="none">
      <fr-data-table
          :columns="columns"
          :items="maps"
          item-value="mapId"
          :sort-by="{ key: 'name', order: 'asc' }"
          :search="filter"
          page-size="all"
          empty-text="No maps found"
          @update:current-items="onShown"
      >
        <template #actions>
          <create-map-dialog :on-submit="createAndOpen"/>
        </template>
        <template #top>
          <fr-text-field
              v-model="filter"
              icon="mdi-magnify"
              label="Filter maps"
              clearable
          />
        </template>
        <template #cell.name="{ item }">
          <router-link :to="pathOf(item)" class="map-link font-weight-medium">
            {{ item.name }}
          </router-link>
        </template>
        <template #cell.size="{ item }">{{ sizeOf(item) }}</template>
      </fr-data-table>
    </fr-card>
  </fr-page>
</template>

<script>
import { mapActions, mapState } from "pinia";
import {
  FrAlert, FrCard, FrDataTable, FrFadeIn, FrPage, FrTextField,
} from "@feral-auth/vue-components";
import CreateMapDialog from "@/components/maps/CreateMapDialog.vue";
import { useMapsStore } from "@/store";
import { alertOf } from "@/store/alerts";
import { views } from "@/utils/constants";
import { formatSize } from "@/utils/display";
import sorting from "@/utils/sorting";

export default {
  name: 'MapsPage',

  components: {
    CreateMapDialog, FrAlert, FrCard, FrDataTable, FrFadeIn, FrPage, FrTextField,
  },

  data() {
    return {
      filter: '',
      // How many rows the table shows: every map, or those the filter matches
      shownCount: 0,
      // Only the name sorts. The table's search matches each cell's value
      // on its own, and a missing description matches nothing. Size isn't a
      // field of the map, so the search never reads it
      columns: [
        { label: 'Name', key: 'name', sortRaw: sorting.byProperty('name') },
        { label: 'Description', key: 'description', sortable: false },
        { label: 'Size', key: 'size', sortable: false },
      ],
    };
  },

  computed: {
    ...mapState(useMapsStore, ['maps']),

    alert() {
      return alertOf(useMapsStore());
    },
  },

  methods: {
    ...mapActions(useMapsStore, ['createMap', 'fetchMaps']),

    // Creates the map, then opens it, to place plots on. A failure rejects,
    // so the dialog stays open and says why
    async createAndOpen(map) {
      const created = await this.createMap(map);
      this.$router.push(this.pathOf(created));
    },

    // The map's own page
    pathOf(map) {
      return `${views.dashboard.path}/maps/${map.mapId}`;
    },

    sizeOf(map) {
      return formatSize(map.lengthInInches, map.widthInInches);
    },

    // The table's rows after its search, sort and paging: with every map on
    // one page, the maps the filter matches
    onShown(rows) {
      this.shownCount = rows.length;
    },
  },

  mounted() {
    this.fetchMaps();
  },
}
</script>

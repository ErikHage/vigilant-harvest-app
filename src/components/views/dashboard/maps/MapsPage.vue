<template>
  <fr-page title="Maps">
    <template #actions>
      <fr-text class="map-count" as="span" variant="body2" muted>
        {{ shownCount }} of {{ maps.length }} maps
      </fr-text>
    </template>

    <load-errors :messages="loadErrors"/>

    <fr-card padding="none">
      <fr-data-table
          :columns="columns"
          :items="maps"
          item-value="mapId"
          :sort-by="{ key: 'name', order: 'asc' }"
          :search="filter"
          page-size="all"
          :empty-text="emptyText"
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
          <fr-text :to="pathOf(item)" class="map-link" variant="inherit" weight="medium">
            {{ item.name }}
          </fr-text>
        </template>
        <template #cell.size="{ item }">{{ sizeOf(item) }}</template>
      </fr-data-table>
    </fr-card>
  </fr-page>
</template>

<script>
import { mapActions, mapState } from "pinia";
import {
  FrCard, FrDataTable, FrPage, FrText, FrTextField,
} from "@feral-auth/vue-components";
import CreateMapDialog from "@/components/maps/CreateMapDialog.vue";
import { useCommonStore, useMapsStore } from "@/store";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import { views } from "@/utils/constants";
import { formatSize } from "@/utils/display";
import sorting from "@/utils/sorting";

export default {
  name: 'MapsPage',

  components: {
    CreateMapDialog, FrCard, FrDataTable, FrPage, FrText, FrTextField, LoadErrors,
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
    // the selected planting year: its maps are listed, and a new map is made in it
    ...mapState(useCommonStore, ['plantingYear']),

    // The year's maps, when it has none; otherwise the filter matched none
    emptyText() {
      return this.maps.length === 0 ? `No maps in ${this.plantingYear}` : 'No maps found';
    },

    loadErrors() {
      return [
        useMapsStore().mapsLoadError,
      ];
    },
  },

  methods: {
    ...mapActions(useMapsStore, ['createMap', 'fetchMaps']),

    // Creates the map, then opens it, to place plots on. A failure rejects,
    // so the dialog stays open and says why
    async createAndOpen(map) {
      const created = await this.createMap({ ...map, plantingYear: this.plantingYear });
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
    this.fetchMaps(this.plantingYear);
  },
}
</script>

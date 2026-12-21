<template>
  <fr-page :title="shownMap?.name">
    <template v-if="shownMap" #actions>
      <delete-map-dialog :map="shownMap" :on-submit="deleteAndLeave"/>
      <fr-btn icon="mdi-pencil" :to="editPath">Edit</fr-btn>
    </template>

    <!-- outside the v-if="shownMap", so a map that fails to load says so -->
    <load-errors :messages="loadErrors"/>

    <fr-inline v-if="loading && !shownMap" justify="center">
      <fr-spinner/>
    </fr-inline>

    <fr-stack v-if="shownMap">
      <fr-stack gap="small" class="map-summary">
        <fr-text v-if="shownMap.description" class="map-description">{{ shownMap.description }}</fr-text>
        <fr-text class="map-size-summary" muted>{{ size }}</fr-text>
        <fr-text class="map-year" muted>Planting year {{ shownMap.plantingYear }}</fr-text>
      </fr-stack>

      <fr-card>
        <fr-stack>
          <garden-map-drawing :map="shownMap"/>
          <fr-text v-if="shownMap.plots.length === 0" class="map-empty" muted align="center">
            No plots on this map yet
          </fr-text>
        </fr-stack>
      </fr-card>
    </fr-stack>
  </fr-page>
</template>

<script>
import { mapActions, mapState } from "pinia";
import { FrBtn, FrCard, FrInline, FrPage, FrSpinner, FrStack, FrText } from "@feral-auth/vue-components";
import DeleteMapDialog from "@/components/maps/DeleteMapDialog.vue";
import GardenMapDrawing from "@/components/maps/GardenMapDrawing.vue";
import { useMapsStore } from "@/store";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import { views } from "@/utils/constants";
import { formatSize } from "@/utils/display";

export default {
  name: 'MapDetailsPage',

  components: {
    DeleteMapDialog, FrBtn, FrCard, FrInline, FrPage, FrSpinner, FrStack, FrText, GardenMapDrawing, LoadErrors,
  },

  computed: {
    ...mapState(useMapsStore, ['map', 'loading']),

    loadErrors() {
      return [
        useMapsStore().mapLoadError,
      ];
    },

    mapId() {
      return this.$route.params.mapId;
    },

    // The store's map, once it's this page's: not another map fetched
    // earlier, nor any map when this one failed to load
    shownMap() {
      return this.map?.mapId === this.mapId ? this.map : null;
    },

    editPath() {
      return `${views.dashboard.path}/maps/${this.mapId}/edit`;
    },

    size() {
      return formatSize(this.shownMap.lengthInInches, this.shownMap.widthInInches);
    },
  },

  methods: {
    ...mapActions(useMapsStore, ['deleteMap', 'fetchMap']),

    // Deletes the map, then goes back to the list. A failure rejects, so the
    // confirmation stays open and says why
    async deleteAndLeave() {
      await this.deleteMap(this.mapId);
      this.$router.push(`${views.dashboard.path}/maps`);
    },
  },

  mounted() {
    this.fetchMap(this.mapId);
  },
}
</script>

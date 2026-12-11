<template>
  <fr-page :title="shownMap?.name">
    <template v-if="shownMap" #actions>
      <delete-map-dialog :map="shownMap" :on-submit="deleteAndLeave"/>
      <fr-btn icon="mdi-pencil" :to="editPath">Edit</fr-btn>
    </template>

    <!-- outside the v-if="shownMap", so a map that fails to load says so -->
    <fr-fade-in>
      <!-- The store says error, which FrAlert calls danger -->
      <fr-alert v-if="alert.isVisible" :color="alert.type === 'error' ? 'danger' : alert.type" :text="alert.message" class="mb-4"/>
    </fr-fade-in>

    <div v-if="loading && !shownMap" class="d-flex justify-center mt-10">
      <fr-spinner/>
    </div>

    <template v-if="shownMap">
      <div class="map-summary mb-4">
        <p v-if="shownMap.description" class="map-description text-body-large mb-1">{{ shownMap.description }}</p>
        <p class="map-size-summary text-medium-emphasis">{{ size }}</p>
      </div>

      <fr-card>
        <garden-map-drawing :map="shownMap"/>
        <p v-if="shownMap.plots.length === 0" class="map-empty text-medium-emphasis text-center mt-3 mb-0">
          No plots on this map yet
        </p>
      </fr-card>
    </template>
  </fr-page>
</template>

<script>
import { mapActions, mapState } from "pinia";
import { FrAlert, FrBtn, FrCard, FrFadeIn, FrPage, FrSpinner } from "@feral-auth/vue-components";
import DeleteMapDialog from "@/components/maps/DeleteMapDialog.vue";
import GardenMapDrawing from "@/components/maps/GardenMapDrawing.vue";
import { useMapsStore } from "@/store";
import { alertOf } from "@/store/alerts";
import { views } from "@/utils/constants";
import { formatSize } from "@/utils/display";

export default {
  name: 'MapDetailsPage',

  components: {
    DeleteMapDialog, FrAlert, FrBtn, FrCard, FrFadeIn, FrPage, FrSpinner, GardenMapDrawing,
  },

  computed: {
    ...mapState(useMapsStore, ['map', 'loading']),

    alert() {
      return alertOf(useMapsStore());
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

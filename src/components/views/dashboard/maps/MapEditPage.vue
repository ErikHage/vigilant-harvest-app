<template>
  <fr-page :title="shownMap ? `Edit ${shownMap.name}` : undefined">
    <template v-if="shownMap" #actions>
      <fr-btn variant="text" :to="mapPath">Cancel</fr-btn>
      <fr-btn :disabled="!isComplete" :loading="saving" @click="save">Save</fr-btn>
    </template>

    <!-- outside the v-if="shownMap", so a map that fails to load says so -->
    <load-errors :messages="loadErrors"/>

    <fr-inline v-if="loading && !shownMap" justify="center">
      <fr-spinner/>
    </fr-inline>

    <fr-stack v-if="shownMap && form">
      <fr-alert v-if="saveError" color="danger" :text="saveError" class="save-error"/>

      <fr-card title="Map">
        <!-- 1.x fields keep no room for a message, so the stack spaces them -->
        <fr-stack>
          <fr-text-field :model-value="shownMap.plantingYear" label="Planting year" class="map-year" readonly/>
          <fr-text-field v-model="form.name" label="Name" :rules="[rules.name]"/>
          <fr-textarea v-model="form.description" label="Description" rows="2" auto-grow/>
          <fr-text-field
              v-model.number="form.lengthInInches"
              label="Length (inches)"
              type="number"
              min="1"
              :rules="[rules.size]"
              :hint="sizeHint(form.lengthInInches, 'west to east')"
              persistent-hint
          />
          <fr-text-field
              v-model.number="form.widthInInches"
              label="Width (inches)"
              type="number"
              min="1"
              :rules="[rules.size]"
              :hint="sizeHint(form.widthInInches, 'north to south')"
              persistent-hint
          />
        </fr-stack>
      </fr-card>

      <fr-card title="Plots" padding="none">
        <fr-table class="map-layout">
          <thead>
          <tr>
            <th>Plot</th>
            <th>From the west (inches)</th>
            <th>From the north (inches)</th>
            <th>Rotated</th>
            <th></th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="placed in form.layout" :key="placed.plotId" class="map-layout__row">
            <td class="map-layout__name">{{ nameOf(placed.plotId) }}</td>
            <td>
              <fr-text-field
                  v-model.number="placed.x"
                  :aria-label="`${nameOf(placed.plotId)} from the west`"
                  type="number"
                  min="0"
                  :rules="[rules.position]"
              />
            </td>
            <td>
              <fr-text-field
                  v-model.number="placed.y"
                  :aria-label="`${nameOf(placed.plotId)} from the north`"
                  type="number"
                  min="0"
                  :rules="[rules.position]"
              />
            </td>
            <td>
              <fr-toggle-switch
                  :model-value="placed.rotated"
                  :aria-label="`Rotate ${nameOf(placed.plotId)}`"
                  :disabled="!canTurn(placed)"
                  size="small"
                  @update:model-value="turn(placed.plotId)"
              />
            </td>
            <td>
              <fr-icon-btn icon="mdi-close" :label="`Remove ${nameOf(placed.plotId)}`" @click="remove(placed.plotId)"/>
            </td>
          </tr>
          <tr v-if="form.layout.length === 0">
            <td colspan="5">
              <fr-text muted align="center">No plots on this map yet</fr-text>
            </td>
          </tr>
          </tbody>
        </fr-table>
        <div class="add-plot">
          <fr-select
              :model-value="null"
              :options="unplacedPlots"
              option-value="plotId"
              :option-label="optionLabel"
              :option-description="optionDescription"
              :option-disabled="isOnAnotherMap"
              label="Add plot"
              @update:model-value="place"
          />
        </div>
      </fr-card>

      <fr-card title="Preview">
        <fr-stack>
          <garden-map-drawing
              :map="preview"
              :problem-plot-ids="problemPlotIds"
              editable
              @move="moveTo"
              @turn="turn"
              @remove="remove"
          />
          <fr-text v-if="problemsInWords" class="layout-problems" color="danger">{{ problemsInWords }}</fr-text>
        </fr-stack>
      </fr-card>
    </fr-stack>
  </fr-page>
</template>

<script>
import { mapActions, mapState } from "pinia";
import {
  FrAlert, FrBtn, FrCard, FrIconBtn, FrInline, FrPage, FrSelect, FrSpinner, FrStack, FrTable, FrText, FrTextarea, FrTextField,
  FrToggleSwitch,
} from "@feral-auth/vue-components";
import GardenMapDrawing from "@/components/maps/GardenMapDrawing.vue";
import { useMapsStore, usePlotsStore } from "@/store";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import { views } from "@/utils/constants";
import { formatInches } from "@/utils/display";
import { hasText, isWholeNumber } from "@/utils/form-rules";
import { describeLayoutProblems, findLayoutProblems, footprintOf, plotsWithProblems, turnInside } from "@/utils/maps";
import { saveFailureMessage } from "@/utils/save-failures";
import sorting from "@/utils/sorting";

/**
 * Edits a map: its name, description and size, and its layout. Each placed
 * plot has its corner's place, in inches from the map's north-west corner,
 * and whether it's turned; a plot can be added, at the corner, or removed.
 * A preview redraws the map as it's edited, and a plot can be dragged on it,
 * or turned or removed from its menu. A drag or a turn keeps the plot inside
 * the map; a typed place isn't held to it. The preview outlines in red, and
 * names under it, each plot the service would refuse: past the map's edge,
 * or overlapping another plot. Save sends it all at once, problems or not:
 * the service still checks the layout, and a refused save keeps what was
 * entered and gives the service's reason.
 */
export default {
  name: 'MapEditPage',

  components: {
    FrAlert, FrBtn, FrCard, FrIconBtn, FrInline, FrPage, FrSelect, FrSpinner, FrStack, FrTable, FrText, FrTextarea,
    FrTextField, FrToggleSwitch, GardenMapDrawing, LoadErrors,
  },

  data() {
    return {
      // The map as edited, once loaded
      form: null,
      // Every placement, on any map, as the service last said
      placements: [],
      saving: false,
      saveError: '',
      rules: {
        name: value => hasText(value) || 'A name is required',
        size: value => isWholeNumber(value, 1) || 'A whole number of inches, at least 1',
        position: value => isWholeNumber(value, 0) || 'A whole number of inches, 0 or more',
      },
    };
  },

  computed: {
    ...mapState(useMapsStore, ['map', 'loading']),
    ...mapState(usePlotsStore, ['plots', 'plotsById']),

    loadErrors() {
      return [
        useMapsStore().mapLoadError,
        useMapsStore().placementsLoadError,
        usePlotsStore().plotsLoadError,
      ];
    },

    mapId() {
      return this.$route.params.mapId;
    },

    mapPath() {
      return `${views.dashboard.path}/maps/${this.mapId}`;
    },

    // The store's map, once it's this page's
    shownMap() {
      return this.map?.mapId === this.mapId ? this.map : null;
    },

    isComplete() {
      return hasText(this.form?.name)
          && isWholeNumber(this.form.lengthInInches, 1)
          && isWholeNumber(this.form.widthInInches, 1)
          && this.form.layout.every(placed => isWholeNumber(placed.x, 0) && isWholeNumber(placed.y, 0));
    },

    // The map each plot on another map is on, by plot id. This map's own
    // are left out: one taken off it in this edit is free to add back
    elsewhere() {
      return Object.fromEntries(this.placements
          .filter(placement => placement.mapId !== this.mapId)
          .map(placement => [placement.plotId, placement.mapName]));
    },

    // Every plot not on this map, by name, to add
    unplacedPlots() {
      const placed = new Set(this.form.layout.map(each => each.plotId));
      return [...this.plots].filter(plot => !placed.has(plot.plotId)).sort(sorting.sortByFriendlyName);
    },

    // The map as edited, as the drawing takes it. A size not yet valid
    // keeps the saved one, and a plot not yet placed at a valid corner
    // isn't drawn
    preview() {
      return {
        mapId: this.mapId,
        lengthInInches: isWholeNumber(this.form.lengthInInches, 1) ? Number(this.form.lengthInInches) : this.shownMap.lengthInInches,
        widthInInches: isWholeNumber(this.form.widthInInches, 1) ? Number(this.form.widthInInches) : this.shownMap.widthInInches,
        plots: this.form.layout
            .filter(placed => isWholeNumber(placed.x, 0) && isWholeNumber(placed.y, 0) && this.plotOf(placed.plotId))
            .map(placed => {
              const plot = this.sizedPlotOf(placed.plotId);
              return {
                plotId: placed.plotId,
                friendlyName: plot.friendlyName,
                plotType: plot.plotType,
                isActive: plot.isActive,
                x: Number(placed.x),
                y: Number(placed.y),
                rotated: placed.rotated,
                ...footprintOf(plot, placed.rotated),
              };
            }),
      };
    },

    // What the service would refuse in the preview's layout. A plot the
    // preview leaves out, its place half typed, isn't checked
    layoutProblems() {
      return findLayoutProblems(this.preview, this.preview.plots);
    },

    problemPlotIds() {
      return plotsWithProblems(this.layoutProblems);
    },

    problemsInWords() {
      return describeLayoutProblems(this.layoutProblems, this.nameOf);
    },
  },

  methods: {
    ...mapActions(useMapsStore, ['fetchMap', 'updateMap', 'fetchPlacements']),
    ...mapActions(usePlotsStore, ['fetchPlots']),

    // A plot's details: from the plots list, or, for a placed plot that
    // isn't in it yet, from the map
    plotOf(plotId) {
      return this.plotsById[plotId] ?? this.shownMap.plots.find(plot => plot.plotId === plotId);
    },

    // A plot as it's drawn: at the size it was placed at, for a plot already
    // on the saved map, which keeps that size when it's moved or turned;
    // otherwise at its size now, which a plot new to the map is placed at.
    // The map sends a plot's extents after any turn, so a turned one's are
    // swapped back
    sizedPlotOf(plotId) {
      const plot = this.plotOf(plotId);
      const saved = this.shownMap.plots.find(each => each.plotId === plotId);
      if (!plot || !saved) {
        return plot;
      }
      return {
        ...plot,
        lengthInInches: saved.rotated ? saved.widthOnMap : saved.lengthOnMap,
        widthInInches: saved.rotated ? saved.lengthOnMap : saved.widthOnMap,
      };
    },

    nameOf(plotId) {
      return this.plotOf(plotId)?.friendlyName ?? plotId;
    },

    // An option to add: inactive plots say so, and a plot on another map
    // says which, and can't be chosen
    optionLabel(plot) {
      return plot.isActive ? plot.friendlyName : `${plot.friendlyName} (inactive)`;
    },

    optionDescription(plot) {
      const onMap = this.elsewhere[plot.plotId];
      return onMap ? `on ${onMap}` : undefined;
    },

    isOnAnotherMap(plot) {
      return this.elsewhere[plot.plotId] !== undefined;
    },

    sizeHint(inches, direction) {
      return isWholeNumber(inches, 1) ? `${formatInches(Number(inches))}, ${direction}` : direction;
    },

    // Placed at the map's north-west corner, not turned, to be moved from there
    place(plotId) {
      if (plotId) {
        this.form.layout.push({ plotId, x: 0, y: 0, rotated: false });
      }
    },

    placedOf(plotId) {
      return this.form.layout.find(placed => placed.plotId === plotId);
    },

    // From a drag on the preview, already whole inches inside the map
    moveTo(plotId, { x, y }) {
      const placed = this.placedOf(plotId);
      if (placed) {
        placed.x = x;
        placed.y = y;
      }
    },

    // A plot's layout once turned, kept inside the map; its place stays as
    // typed while it isn't a whole number yet. Null when it can't be turned:
    // turned, it's longer or wider than the map
    turnedPlacement(placed) {
      const plot = this.sizedPlotOf(placed.plotId);
      if (!plot) {
        return null;
      }
      const isPlaced = isWholeNumber(placed.x, 0) && isWholeNumber(placed.y, 0);
      const turned = turnInside({
        x: isPlaced ? Number(placed.x) : 0,
        y: isPlaced ? Number(placed.y) : 0,
        rotated: placed.rotated,
        ...footprintOf(plot, placed.rotated),
      }, this.preview);
      if (!turned) {
        return null;
      }
      return isPlaced ? { x: turned.x, y: turned.y, rotated: turned.rotated } : { rotated: turned.rotated };
    },

    canTurn(placed) {
      return this.turnedPlacement(placed) !== null;
    },

    // From the table's switch or the preview's menu
    turn(plotId) {
      const placed = this.placedOf(plotId);
      const turned = placed && this.turnedPlacement(placed);
      if (turned) {
        Object.assign(placed, turned);
      }
    },

    remove(plotId) {
      this.form.layout = this.form.layout.filter(placed => placed.plotId !== plotId);
    },

    async save() {
      this.saving = true;
      this.saveError = '';
      try {
        await this.updateMap(this.mapId, {
          name: this.form.name,
          // none, rather than blank
          description: hasText(this.form.description) ? this.form.description : null,
          lengthInInches: Number(this.form.lengthInInches),
          widthInInches: Number(this.form.widthInInches),
          plots: this.form.layout.map(placed => ({
            plotId: placed.plotId, x: Number(placed.x), y: Number(placed.y), rotated: placed.rotated,
          })),
        });
        this.$router.push(this.mapPath);
      } catch (err) {
        this.saveError = saveFailureMessage(err);
      } finally {
        this.saving = false;
      }
    },
  },

  async mounted() {
    await Promise.all([
      this.fetchMap(this.mapId),
      this.fetchPlots(),
    ]);
    if (this.shownMap) {
      // a plot is on one map in each year, so only this map's year can hold it elsewhere
      this.placements = await this.fetchPlacements(this.shownMap.plantingYear) ?? [];
      this.form = {
        name: this.shownMap.name,
        description: this.shownMap.description ?? '',
        lengthInInches: this.shownMap.lengthInInches,
        widthInInches: this.shownMap.widthInInches,
        layout: this.shownMap.plots.map(({ plotId, x, y, rotated }) => ({ plotId, x, y, rotated })),
      };
    }
  },
}
</script>

<style scoped>
/* the Plots card has no padding, for its table; the select under it keeps the card's inset */
.add-plot {
  padding: 16px;
}
</style>

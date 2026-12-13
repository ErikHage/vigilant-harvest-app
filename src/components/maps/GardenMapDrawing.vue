<template>
  <div class="garden-map-drawing">
    <!-- One unit is one inch. A click on the map, off every plot, hides the card -->
    <svg
        ref="svg"
        :class="['garden-map', { 'garden-map--editable': editable }]"
        :viewBox="scale.viewBox"
        xmlns="http://www.w3.org/2000/svg"
        @click="hideCard"
    >
      <defs>
        <clipPath v-for="plot in map.plots" :id="clipIdOf(plot)" :key="plot.plotId">
          <rect :x="plot.x" :y="plot.y" :width="plot.lengthOnMap" :height="plot.widthOnMap"/>
        </clipPath>
      </defs>

      <rect class="map-ground" x="0" y="0" :width="map.lengthInInches" :height="map.widthInInches" :fill="colours.ground"/>

      <line
          v-for="line in grid.vertical"
          :key="`v${line.at}`"
          :class="['grid-line', { 'grid-line--major': line.major }]"
          :x1="line.at" y1="0" :x2="line.at" :y2="map.widthInInches"
          :stroke="colours.gridLine"
      />
      <line
          v-for="line in grid.horizontal"
          :key="`h${line.at}`"
          :class="['grid-line', { 'grid-line--major': line.major }]"
          x1="0" :y1="line.at" :x2="map.lengthInInches" :y2="line.at"
          :stroke="colours.gridLine"
      />

      <g
          v-for="plot in drawnPlots"
          :key="plot.plotId"
          :class="['map-plot', {
            'map-plot--inactive': !plot.isActive,
            'map-plot--dragged': isDragged(plot),
            'map-plot--problem': hasProblem(plot),
          }]"
          role="img"
          :aria-label="plot.friendlyName"
          @pointerenter="onPointerEnter(plot, $event)"
          @pointerleave="onPointerLeave"
          @pointerdown="startDrag(plot, $event)"
          @contextmenu="openMenu(plot, $event)"
          @click.stop="onClick(plot, $event)"
      >
        <rect
            class="map-plot__bed"
            :x="plot.x" :y="plot.y" :width="plot.lengthOnMap" :height="plot.widthOnMap"
            :fill="colourOf(plot.plotType)"
            :stroke="colours.plotBorder"
        />
        <!-- the name wrapped to fit the plot, its lines centred in it -->
        <text
            v-if="labels[plot.plotId]"
            class="map-plot__label"
            :font-size="labels[plot.plotId].size"
            :clip-path="`url(#${clipIdOf(plot)})`"
            :fill="colours.plotName"
            text-anchor="middle"
        >
          <tspan
              v-for="(line, index) in labels[plot.plotId].lines"
              :key="index"
              :x="plot.x + plot.lengthOnMap / 2"
              :y="lineAt(plot, index)"
              dominant-baseline="central"
          >{{ line }}</tspan>
        </text>
      </g>

      <rect
          class="map-edge"
          x="0" y="0" :width="map.lengthInInches" :height="map.widthInInches"
          :stroke="colours.edge"
      />

      <!-- Over every plot and the map's edge, so a plot under another, or
           past the edge, still shows its outline -->
      <rect
          v-for="plot in outlinedPlots"
          :key="`outline-${plot.plotId}`"
          :class="['map-plot-outline', { 'map-plot-outline--inactive': !plot.isActive }]"
          :x="plot.x" :y="plot.y" :width="plot.lengthOnMap" :height="plot.widthOnMap"
          :stroke="colours.problemOutline"
      />

      <text
          class="map-size map-size--length"
          :x="map.lengthInInches / 2" :y="-scale.margin / 2"
          :font-size="scale.fontSize"
          text-anchor="middle" dominant-baseline="central"
      >{{ formatInches(map.lengthInInches) }}</text>
      <text
          class="map-size map-size--width"
          :x="-scale.margin / 2" :y="map.widthInInches / 2"
          :font-size="scale.fontSize"
          :transform="`rotate(-90 ${-scale.margin / 2} ${map.widthInInches / 2})`"
          text-anchor="middle" dominant-baseline="central"
      >{{ formatInches(map.widthInInches) }}</text>
      <text
          class="map-north"
          :x="map.lengthInInches + scale.margin / 2" :y="-scale.margin / 2"
          :font-size="scale.fontSize * 1.2"
          text-anchor="middle" dominant-baseline="central"
      >N ↑</text>
    </svg>

    <fr-inline class="map-key" wrap>
      <fr-inline v-if="legend.length > 0" class="map-legend" wrap>
        <fr-inline v-for="entry in legend" :key="entry.type" class="map-legend__entry" gap="small">
          <span class="map-legend__swatch" :style="{ backgroundColor: entry.colour, borderColor: colours.plotBorder }"/>
          {{ entry.type }}
        </fr-inline>
        <fr-inline v-if="hasInactive" class="map-legend__entry" gap="small">
          <span class="map-legend__swatch map-legend__swatch--inactive" :style="{ borderColor: colours.plotBorder }"/>
          Inactive
        </fr-inline>
      </fr-inline>
      <fr-spacer/>
      <span class="map-grid-key">{{ gridKey(gridSpacing) }}</span>
      <fr-select
          v-model="gridChoice"
          :options="gridOptions"
          option-label="title"
          label="Grid"
          class="map-grid-select"
      />
    </fr-inline>

    <fr-tooltip
        :model-value="activePlot != null"
        :target="cardTarget"
        location="top"
        :open-on-hover="false"
        :open-on-click="false"
        :open-on-focus="false"
    >
      <template #content>
        <div v-if="activePlot" class="map-plot-card">
          <fr-text class="map-plot-card__name" as="div" variant="inherit" weight="bold">{{ activePlot.friendlyName }}</fr-text>
          <div v-for="line in describePlot(activePlot)" :key="line" class="map-plot-card__line">{{ line }}</div>
        </div>
      </template>
    </fr-tooltip>

    <fr-menu
        v-if="editable"
        v-model="menuOpen"
        :target="menuTarget"
    >
      <fr-list v-if="menuPlot" class="map-plot-menu">
        <fr-list-item
            class="map-plot-menu__turn"
            :title="menuPlot.rotated ? 'Unrotate' : 'Rotate'"
            :disabled="!canTurn(menuPlot)"
            @click="choose('turn')"
        />
        <fr-list-item class="map-plot-menu__remove" title="Remove" @click="choose('remove')"/>
      </fr-list>
    </fr-menu>
  </div>
</template>

<script>
import { FrInline, FrList, FrListItem, FrMenu, FrSelect, FrSpacer, FrText, FrTooltip } from "@feral-auth/vue-components";
import { formatInches } from "@/utils/display";
import {
  autoGridSpacing, colourOf, describePlot, dragTo, drawingScale, gridKey, gridLines, gridSpacings, labelOf, legendOf, mapColours,
  turnInside,
} from "@/utils/maps";

/**
 * A garden map, drawn to scale: the map's ground, a one-foot grid, each
 * placed plot filled by its type and named, the map's size on its top and
 * left edges, and north. Pointing at a plot, or tapping it, shows a card of
 * its details; tapping elsewhere on the map hides it. Under it, a key says
 * what a grid square is, and a select changes the grid's spacing: by default
 * the map's size chooses it. The choice isn't kept: a new visit is Auto.
 *
 * An editable drawing also lets a plot be dragged, a whole inch at a time and
 * kept inside the map, and gives each plot a menu on a right-click (or a long
 * press) to turn or remove it. It changes nothing itself: it emits `move`,
 * `turn` and `remove` with the plot's id, and the map it's given redraws it.
 */
export default {
  name: 'GardenMapDrawing',

  components: { FrInline, FrList, FrListItem, FrMenu, FrSelect, FrSpacer, FrText, FrTooltip },

  props: {
    // As GET /maps/:mapId sends it: its size, and its plots, each placed
    map: {
      type: Object,
      required: true,
    },
    // Whether plots can be dragged, and have a menu
    editable: {
      type: Boolean,
      default: false,
    },
    // The ids of plots to outline in red: ones the service would refuse,
    // past the map's edge or overlapping another plot
    problemPlotIds: {
      type: Array,
      default: () => [],
    },
  },

  emits: ['move', 'turn', 'remove'],

  data() {
    return {
      activePlot: null,
      cardTarget: undefined,
      // The drag under way, if any: the plot's id, the pointer, where both
      // started, and the screen's pixels to an inch
      drag: null,
      // Set when a drag ends, so the click that follows it shows no card
      dragEnded: false,
      // The menu, and the plot it was last opened on. The plot stays while
      // the menu closes, so its items aren't drawn again under a pointer
      menuOpen: false,
      menuPlot: null,
      menuTarget: undefined,
      // The grid's spacing in inches, or 'auto' for the map's own
      gridChoice: 'auto',
    };
  },

  computed: {
    colours() {
      return mapColours;
    },

    scale() {
      return drawingScale(this.map.lengthInInches, this.map.widthInInches);
    },

    autoGridSpacing() {
      return autoGridSpacing(this.map.lengthInInches, this.map.widthInInches);
    },

    gridSpacing() {
      return this.gridChoice === 'auto' ? this.autoGridSpacing : this.gridChoice;
    },

    // Auto first, saying what it gives this map, then each spacing
    gridOptions() {
      return [
        { title: `Auto (${formatInches(this.autoGridSpacing)})`, value: 'auto' },
        ...gridSpacings.map(spacing => ({ title: formatInches(spacing), value: spacing })),
      ];
    },

    grid() {
      return gridLines(this.map.lengthInInches, this.map.widthInInches, this.gridSpacing);
    },

    legend() {
      return legendOf(this.map.plots);
    },

    hasInactive() {
      return this.map.plots.some(plot => !plot.isActive);
    },

    // The plots in drawing order: the one being dragged last, so on top
    drawnPlots() {
      const dragged = this.drag?.moved ? this.drag.plotId : undefined;
      return dragged === undefined
          ? this.map.plots
          : [...this.map.plots.filter(plot => plot.plotId !== dragged), ...this.map.plots.filter(plot => plot.plotId === dragged)];
    },

    // each drawn plot's name, fitted to it
    labels() {
      return Object.fromEntries(this.drawnPlots.map(plot => [plot.plotId, labelOf(plot, this.scale.fontSize)]));
    },

    outlinedPlots() {
      return this.drawnPlots.filter(plot => this.hasProblem(plot));
    },
  },

  methods: {
    colourOf,
    describePlot,
    formatInches,
    gridKey,

    // the middle of a name's line, the lines centred down the plot
    lineAt(plot, index) {
      const { lines, lineHeight } = this.labels[plot.plotId];
      return plot.y + plot.widthOnMap / 2 + (index - (lines.length - 1) / 2) * lineHeight;
    },

    clipIdOf(plot) {
      return `map-plot-clip-${plot.plotId}`;
    },

    showCard(plot, event) {
      this.activePlot = plot;
      this.cardTarget = event.currentTarget;
    },

    hideCard() {
      this.activePlot = null;
    },

    hasProblem(plot) {
      return this.problemPlotIds.includes(plot.plotId);
    },

    isDragged(plot) {
      return this.drag?.moved === true && this.drag.plotId === plot.plotId;
    },

    // A press on a plot may start a drag: a mouse's main button, a touch or
    // a pen. It's a drag once the pointer travels an inch on the map; less,
    // and it's a click, which shows the card. The pointer is followed on the
    // window, not the plot: moving the plot to the top of the drawing moves
    // its element, which would lose a pointer capture
    startDrag(plot, event) {
      this.dragEnded = false;
      if (!this.editable || (event.pointerType === 'mouse' && event.button !== 0)) {
        return;
      }
      const ctm = this.$refs.svg.getScreenCTM?.();
      if (!ctm) {
        return;
      }
      this.drag = {
        plotId: plot.plotId,
        pointerId: event.pointerId,
        from: { x: event.clientX, y: event.clientY },
        start: { x: plot.x, y: plot.y },
        pixelsPerInch: { x: ctm.a, y: ctm.d },
        moved: false,
      };
      window.addEventListener('pointermove', this.moveDrag);
      window.addEventListener('pointerup', this.endDrag);
      window.addEventListener('pointercancel', this.cancelDrag);
      window.addEventListener('keydown', this.onKeyDown);
    },

    moveDrag(event) {
      const drag = this.drag;
      if (!drag || event.pointerId !== drag.pointerId) {
        return;
      }
      const travel = {
        x: (event.clientX - drag.from.x) / drag.pixelsPerInch.x,
        y: (event.clientY - drag.from.y) / drag.pixelsPerInch.y,
      };
      if (!drag.moved && Math.max(Math.abs(travel.x), Math.abs(travel.y)) < 1) {
        return;
      }
      drag.moved = true;
      this.hideCard();
      const plot = this.map.plots.find(each => each.plotId === drag.plotId);
      if (!plot) {
        return;
      }
      const to = dragTo(plot, drag.start, travel, this.map);
      if (to.x !== plot.x || to.y !== plot.y) {
        this.$emit('move', drag.plotId, to);
      }
    },

    endDrag(event) {
      if (this.drag && event.pointerId === this.drag.pointerId) {
        this.dragEnded = this.drag.moved;
        this.stopDrag();
      }
    },

    // Escape, or a pointer the browser takes back, puts the plot back where
    // the drag started
    cancelDrag() {
      const drag = this.drag;
      if (drag) {
        if (drag.moved) {
          this.$emit('move', drag.plotId, { ...drag.start });
        }
        this.stopDrag();
      }
    },

    onKeyDown(event) {
      if (event.key === 'Escape') {
        this.cancelDrag();
      }
    },

    stopDrag() {
      this.forgetWindow();
      this.drag = null;
    },

    forgetWindow() {
      window.removeEventListener('pointermove', this.moveDrag);
      window.removeEventListener('pointerup', this.endDrag);
      window.removeEventListener('pointercancel', this.cancelDrag);
      window.removeEventListener('keydown', this.onKeyDown);
    },

    onClick(plot, event) {
      if (this.dragEnded) {
        this.dragEnded = false;
        return;
      }
      this.showCard(plot, event);
    },

    // A right-click, or a long press on a touch screen
    openMenu(plot, event) {
      if (!this.editable) {
        return;
      }
      event.preventDefault();
      this.cancelDrag();
      this.hideCard();
      this.menuPlot = plot;
      this.menuTarget = [event.clientX, event.clientY];
      this.menuOpen = true;
    },

    canTurn(plot) {
      return turnInside(plot, this.map) !== null;
    },

    choose(action) {
      this.menuOpen = false;
      this.$emit(action, this.menuPlot.plotId);
    },

    // A mouse shows the card while it's on the plot. A touch screen has no
    // hover: a tap's own pointer events are ignored, and its click shows
    // the card, which stays until a tap elsewhere. (After a tap the browser
    // sends a mouseleave, which is why these are pointer events, not mouse
    // ones: only pointer events say what pointed)
    onPointerEnter(plot, event) {
      if (event.pointerType === 'mouse' && !this.drag) {
        this.showCard(plot, event);
      }
    },

    onPointerLeave(event) {
      if (event.pointerType === 'mouse' && !this.drag?.moved) {
        this.hideCard();
      }
    },
  },

  unmounted() {
    this.forgetWindow();
  },
}
</script>

<style scoped>
/* Lines are in screen pixels, whatever the map's size in inches */
.grid-line,
.map-edge,
.map-plot__bed,
.map-plot-outline {
  vector-effect: non-scaling-stroke;
}

.garden-map {
  display: block;
  width: 100%;
  max-height: 70vh;
}

.grid-line {
  stroke-opacity: 0.12;
  stroke-width: 1px;
}

.grid-line--major {
  stroke-opacity: 0.3;
  stroke-width: 1.5px;
}

.map-edge {
  fill: none;
  stroke-width: 2px;
}

.map-plot {
  cursor: pointer;
}

/* A drag over the drawing selects none of its text. A finger on the drawing
   drags a plot rather than scrolling the page: Chrome ignores touch-action
   on an SVG group, so it's the whole drawing's, and the page scrolls only
   from outside it */
.garden-map--editable {
  user-select: none;
  touch-action: none;
}

.garden-map--editable .map-plot {
  cursor: grab;
}

.garden-map--editable .map-plot--dragged {
  cursor: grabbing;
}

.map-plot__bed {
  stroke-width: 1.5px;
}

.map-plot--inactive {
  opacity: 0.45;
}

.map-plot--inactive .map-plot__bed {
  stroke-dasharray: 6px 4px;
}

/* A fixed red (mapColours.problemOutline), not the theme's error colour:
   the drawing's own colours are fixed and light in both themes, and the dark
   theme's error colour is too pale on them. At full opacity, even for an
   inactive plot, which keeps its dashes. It catches no pointer, so the plot
   under it can still be dragged */
.map-plot-outline {
  fill: none;
  stroke-width: 2.5px;
  pointer-events: none;
}

.map-plot-outline--inactive {
  stroke-dasharray: 6px 4px;
}

.map-plot__label {
  pointer-events: none;
}

.map-size,
.map-north {
  fill: currentColor;
}

/* the key sits under the drawing */
.map-key {
  margin-top: 12px;
}

.map-grid-select {
  flex: 0 0 9rem;
}

.map-legend__swatch {
  display: inline-block;
  width: 1rem;
  height: 1rem;
  border: 1px solid;
  border-radius: 2px;
}

.map-legend__swatch--inactive {
  background: transparent;
  border-style: dashed;
  opacity: 0.6;
}
</style>

<template>
  <div class="garden-map-drawing">
    <!-- One unit is one inch. A click on the map, off every plot, hides the card -->
    <svg
        class="garden-map"
        :viewBox="scale.viewBox"
        xmlns="http://www.w3.org/2000/svg"
        @click="hideCard"
    >
      <defs>
        <clipPath v-for="plot in map.plots" :id="clipIdOf(plot)" :key="plot.plotId">
          <rect :x="plot.x" :y="plot.y" :width="plot.lengthOnMap" :height="plot.widthOnMap"/>
        </clipPath>
      </defs>

      <rect class="map-ground" x="0" y="0" :width="map.lengthInInches" :height="map.widthInInches"/>

      <line
          v-for="line in grid.vertical"
          :key="`v${line.at}`"
          :class="['grid-line', { 'grid-line--major': line.major }]"
          :x1="line.at" y1="0" :x2="line.at" :y2="map.widthInInches"
      />
      <line
          v-for="line in grid.horizontal"
          :key="`h${line.at}`"
          :class="['grid-line', { 'grid-line--major': line.major }]"
          x1="0" :y1="line.at" :x2="map.lengthInInches" :y2="line.at"
      />

      <g
          v-for="plot in map.plots"
          :key="plot.plotId"
          :class="['map-plot', { 'map-plot--inactive': !plot.isActive }]"
          role="img"
          :aria-label="plot.friendlyName"
          @pointerenter="onPointerEnter(plot, $event)"
          @pointerleave="onPointerLeave"
          @click.stop="showCard(plot, $event)"
      >
        <rect
            class="map-plot__bed"
            :x="plot.x" :y="plot.y" :width="plot.lengthOnMap" :height="plot.widthOnMap"
            :fill="colourOf(plot.plotType)"
        />
        <text
            v-if="labelSize(plot, scale.fontSize) > 0"
            class="map-plot__label"
            :x="plot.x + plot.lengthOnMap / 2"
            :y="plot.y + plot.widthOnMap / 2"
            :font-size="labelSize(plot, scale.fontSize)"
            :clip-path="`url(#${clipIdOf(plot)})`"
            text-anchor="middle"
            dominant-baseline="central"
        >{{ plot.friendlyName }}</text>
      </g>

      <rect
          class="map-edge"
          x="0" y="0" :width="map.lengthInInches" :height="map.widthInInches"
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

    <div v-if="legend.length > 0" class="map-legend d-flex flex-wrap ga-4 mt-3">
      <span v-for="entry in legend" :key="entry.type" class="map-legend__entry d-flex align-center ga-2">
        <span class="map-legend__swatch" :style="{ backgroundColor: entry.colour }"/>
        {{ entry.type }}
      </span>
      <span v-if="hasInactive" class="map-legend__entry d-flex align-center ga-2">
        <span class="map-legend__swatch map-legend__swatch--inactive"/>
        Inactive
      </span>
    </div>

    <fr-tooltip
        :model-value="activePlot != null"
        :target="cardTarget"
        location="top"
        :open-on-hover="false"
        :open-on-click="false"
        :open-on-focus="false"
    >
      <div v-if="activePlot" class="map-plot-card">
        <div class="map-plot-card__name font-weight-bold">{{ activePlot.friendlyName }}</div>
        <div v-for="line in describePlot(activePlot)" :key="line" class="map-plot-card__line">{{ line }}</div>
      </div>
    </fr-tooltip>
  </div>
</template>

<script>
import { FrTooltip } from "@feral-auth/vue-components";
import { formatInches } from "@/utils/display";
import { colourOf, describePlot, drawingScale, gridLines, labelSize, legendOf } from "@/utils/maps";

/**
 * A garden map, drawn to scale: the map's ground, a one-foot grid, each
 * placed plot filled by its type and named, the map's size on its top and
 * left edges, and north. Pointing at a plot, or tapping it, shows a card of
 * its details; tapping elsewhere on the map hides it.
 */
export default {
  name: 'GardenMapDrawing',

  components: { FrTooltip },

  props: {
    // As GET /maps/:mapId sends it: its size, and its plots, each placed
    map: {
      type: Object,
      required: true,
    },
  },

  data() {
    return {
      activePlot: null,
      cardTarget: undefined,
    };
  },

  computed: {
    scale() {
      return drawingScale(this.map.lengthInInches, this.map.widthInInches);
    },

    grid() {
      return gridLines(this.map.lengthInInches, this.map.widthInInches);
    },

    legend() {
      return legendOf(this.map.plots);
    },

    hasInactive() {
      return this.map.plots.some(plot => !plot.isActive);
    },
  },

  methods: {
    colourOf,
    describePlot,
    formatInches,
    labelSize,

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

    // A mouse shows the card while it's on the plot. A touch screen has no
    // hover: a tap's own pointer events are ignored, and its click shows
    // the card, which stays until a tap elsewhere. (After a tap the browser
    // sends a mouseleave, which is why these are pointer events, not mouse
    // ones: only pointer events say what pointed)
    onPointerEnter(plot, event) {
      if (event.pointerType === 'mouse') {
        this.showCard(plot, event);
      }
    },

    onPointerLeave(event) {
      if (event.pointerType === 'mouse') {
        this.hideCard();
      }
    },
  },
}
</script>

<style scoped>
/* Lines are in screen pixels, whatever the map's size in inches */
.grid-line,
.map-edge,
.map-plot__bed {
  vector-effect: non-scaling-stroke;
}

.garden-map {
  display: block;
  width: 100%;
  max-height: 70vh;
}

.map-ground {
  fill: #f1f8e9;
}

.grid-line {
  stroke: #000;
  stroke-opacity: 0.12;
  stroke-width: 1px;
}

.grid-line--major {
  stroke-opacity: 0.3;
  stroke-width: 1.5px;
}

.map-edge {
  fill: none;
  stroke: #33691e;
  stroke-width: 2px;
}

.map-plot {
  cursor: pointer;
}

.map-plot__bed {
  stroke: #5d4037;
  stroke-width: 1.5px;
}

.map-plot--inactive {
  opacity: 0.45;
}

.map-plot--inactive .map-plot__bed {
  stroke-dasharray: 6px 4px;
}

.map-plot__label {
  fill: #212121;
  pointer-events: none;
}

.map-size,
.map-north {
  fill: currentColor;
}

.map-legend__swatch {
  display: inline-block;
  width: 1rem;
  height: 1rem;
  border: 1px solid #5d4037;
  border-radius: 2px;
}

.map-legend__swatch--inactive {
  background: transparent;
  border-style: dashed;
  opacity: 0.6;
}
</style>

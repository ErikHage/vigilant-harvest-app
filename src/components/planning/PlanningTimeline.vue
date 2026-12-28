<template>
  <fr-text v-if="items.length === 0" muted>No plantings in the plan.</fr-text>
  <!-- wider than a phone, so it scrolls sideways, under the names -->
  <div v-else class="timeline">
    <div class="timeline-body" :style="{ '--months': timeline.months.length }">
      <div class="timeline-lines">
        <div v-for="{ label, at } in timeline.months" :key="label" class="timeline-month-line" :style="{ left: `${at}%` }"/>
        <div
            v-for="{ name, at } in timeline.lines"
            :key="name"
            :class="['timeline-line', `timeline-line--${name}`]"
            :style="{ left: `${at}%` }"/>
      </div>

      <div class="timeline-row">
        <div class="timeline-name"/>
        <div class="timeline-track">
          <fr-text
              v-for="{ label, at } in timeline.months"
              :key="label"
              variant="body2"
              muted
              class="timeline-month"
              :style="{ left: `${at}%` }">
            {{ label }}
          </fr-text>
        </div>
      </div>
      <!-- a row each: the days can be too close for their names to share one -->
      <div v-for="{ name, label, at } in timeline.lines" :key="name" class="timeline-row timeline-row--line">
        <div class="timeline-name"/>
        <div class="timeline-track">
          <fr-text
              variant="body2"
              :class="['timeline-line-label', { 'timeline-line-label--before': at > 70 }]"
              :style="{ left: `${at}%` }">
            {{ label }}
          </fr-text>
        </div>
      </div>

      <div
          v-for="{ planting, isBar, from, to, says } in timeline.rows"
          :key="planting.plantingId"
          class="timeline-row timeline-planting"
          @click="goToPlantingDetailsPage(planting.plantingId)">
        <div class="timeline-name">
          <!-- a button for the keyboard; the row takes its click -->
          <button type="button" :title="planting.plantingName">{{ planting.plantingName }}</button>
          <fr-text as="div" variant="body2" muted truncate>{{ planting.plantName }}</fr-text>
        </div>
        <div class="timeline-track">
          <div class="timeline-days" :style="{ left: `${from}%`, width: `${to - from}%` }">
            <fr-tooltip :text="says">
              <div :class="isBar ? 'timeline-bar' : 'timeline-mark'"/>
            </fr-tooltip>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { FrText, FrTooltip } from '@feral-auth/vue-components';
import { timelineOf } from '@/utils/timeline';

export default {
  name: 'PlanningTimeline',

  components: { FrText, FrTooltip },

  props: {
    // the year's, for its last frost and planting day
    plan: {
      type: Object,
      required: true,
    },
    // the plantings to show, of the plan's
    items: {
      type: Array,
      required: true,
    },
    year: {
      type: Number,
      required: true,
    },
  },

  computed: {
    timeline() {
      return timelineOf(this.plan, this.items, this.year);
    },
  },

  methods: {
    goToPlantingDetailsPage(plantingId) {
      this.$router.push({ name: 'PlantingDetailsPage', params: { plantingId } });
    },
  },
}
</script>

<style scoped>
.timeline {
  --name-width: 180px;
  overflow-x: auto;
}

.timeline-body {
  position: relative;
  min-width: calc(var(--name-width) + var(--months) * 72px);
}

/* behind the rows, and beside the names */
.timeline-lines {
  position: absolute;
  inset: 0 0 0 var(--name-width);
}

.timeline-month-line,
.timeline-line {
  position: absolute;
  top: 0;
  bottom: 0;
}

.timeline-month-line {
  border-left: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}

.timeline-line {
  border-left: 2px dashed rgb(var(--v-theme-primary));
}

.timeline-line--today {
  border-left: 2px solid rgb(var(--v-theme-on-surface));
}

.timeline-line--last-frost {
  border-left-color: rgb(var(--v-theme-warning));
}

.timeline-row {
  position: relative;
  display: flex;
  min-height: 28px;
}

.timeline-row--line {
  min-height: 22px;
}

.timeline-planting {
  min-height: 52px;
  cursor: pointer;
}

.timeline-planting:hover .timeline-track {
  background: rgba(var(--v-theme-on-surface), 0.06);
}

.timeline-planting:hover .timeline-name button {
  text-decoration: underline;
}

/* stays in view as the days scroll under it */
.timeline-name {
  position: sticky;
  left: 0;
  z-index: 1;
  flex: 0 0 var(--name-width);
  align-self: stretch;
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  padding-right: 12px;
  background: rgb(var(--v-theme-surface));
}

.timeline-name button {
  padding: 0;
  border: 0;
  overflow: hidden;
  background: none;
  color: inherit;
  cursor: pointer;
  font: inherit;
  outline-offset: -2px;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.timeline-track {
  position: relative;
  flex: 1;
}

.timeline-month,
.timeline-line-label {
  position: absolute;
  padding: 0 6px;
  white-space: nowrap;
}

/* another line can run behind it */
.timeline-line-label {
  margin-left: 2px;
  background: rgb(var(--v-theme-surface));
}

/* near the end there's no room after the line */
.timeline-line-label--before {
  margin-left: 0;
  transform: translateX(-100%);
}

.timeline-days {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
}

.timeline-days :deep(.fr-tooltip__target) {
  display: flex;
}

.timeline-bar {
  width: 100%;
  min-width: 4px;
  height: 14px;
  border-radius: 4px;
  background: rgb(var(--v-theme-primary));
}

/* centred on its day */
.timeline-mark {
  flex: none;
  width: 14px;
  height: 14px;
  margin-left: -7px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
}

@media (max-width: 600px) {
  .timeline {
    --name-width: 112px;
  }
}
</style>

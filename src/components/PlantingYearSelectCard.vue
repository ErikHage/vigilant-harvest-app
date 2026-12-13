<template>
  <fr-card>
    <fr-stack>
      <!-- stays v-text-field: FrTextField can't hold content (gap list) -->
      <v-text-field
          v-if="selectedYear != null"
          density="compact"
          hide-details
          disabled
      >
        <span :class="flashClass">Currently Selected: {{ selectedYear }}</span>
      </v-text-field>
      <fr-inline>
        <fr-btn
            :disabled="!isNewValueSelected"
            @click="handleSelectYear"
        >Set</fr-btn>
        <fr-select
            v-model="newSelectedYear"
            :options="availableYears"
            label="Select Planting Year"
            class="year-select"/>
      </fr-inline>
    </fr-stack>
  </fr-card>
</template>

<script>
import { FrBtn, FrCard, FrInline, FrSelect, FrStack } from "@feral-auth/vue-components";

export default {
  name: "PlantingYearSelectCard",

  components: { FrBtn, FrCard, FrInline, FrSelect, FrStack },

  props: [
    'availableYears',
    'onSelectYearChange',
    'selectedYear',
  ],

  data() {
    return {
      newSelectedYear: this.selectedYear,
      flashClass: '',
    };
  },

  computed: {
    // As numbers, so the same year given once as a string is no change
    isNewValueSelected() {
      return Number(this.selectedYear) !== Number(this.newSelectedYear);
    },
  },

  methods: {
    handleSelectYear() {
      this.onSelectYearChange(this.newSelectedYear);
    },

    flashGreen() {
      this.flashClass = 'flash-green';
      setTimeout(() => {
        this.flashClass = '';
      }, 500);
    },
  },

  watch: {
    selectedYear() {
      this.flashGreen();
    },
  },
}
</script>

<style scoped>
.year-select {
  flex: 1;
}

.flash-green {
  background-color: #388E3C !important;
  transition: background-color 0.2s ease-in-out;
}
</style>
<template>
  <fr-stack gap="small">
    <fr-card
        v-for="(historyItem, index) in history"
        :key="index"
        padding="small"
        bordered>
      <fr-inline align="center">
        <fr-text>{{ new Date(historyItem.dateCreated).toLocaleDateString() }}</fr-text>
        <fr-chip
            v-if="showStatusChip(historyItem)"
            class="status-chip"
            :color="getColorForStatus(historyItem.plantingStatus)"
            :label="historyItem.plantingStatus"/>
        <fr-text v-if="historyItem.comment" class="multiline">
          {{ describeComment(historyItem.comment) }}
        </fr-text>
      </fr-inline>
    </fr-card>
  </fr-stack>
</template>

<script>
import { FrCard, FrChip, FrInline, FrStack, FrText } from "@feral-auth/vue-components";
import plantingUtils from "@/utils/plantings";

const { plantingActions } = plantingUtils;

export default {
  name: "PlantingHistoryTab",

  components: { FrCard, FrChip, FrInline, FrStack, FrText },

  props: {
    history: Array,
  },

  methods: {
    getColorForStatus(status) {
      return plantingUtils.plantingStatusTone(status);
    },

    showStatusChip(historyItem) {
      return historyItem.plantingStatus !== plantingActions.comment;
    },

    // the service files a creation and an update as JSON
    describeComment(comment) {
      return plantingUtils.describeHistoryComment(comment);
    },
  },
}
</script>

<style scoped>
.status-chip {
  min-width: 85px;
  justify-content: center;
}
/* the comment wraps beside the chip, as a flex item would not shrink below its longest word */
.multiline {
  white-space: pre-wrap;
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
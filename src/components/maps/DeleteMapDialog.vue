<template>
  <fr-dialog
      v-model="open"
      title="Delete Map"
      confirm-text="Delete"
      confirm-color="danger"
      :confirm-loading="deleting"
      @cancel="deleteError = ''"
      @confirm="confirm"
  >
    <template #activator="{ props }">
      <fr-btn v-bind="props" color="danger" variant="tonal" icon="mdi-delete">Delete</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="deleteError" color="danger" :text="deleteError"/>
      <fr-text class="delete-map-question">Delete the map "{{ map.name }}"?</fr-text>
      <fr-text class="delete-map-plots">{{ plotsKept }}</fr-text>
      <fr-text>This can't be undone.</fr-text>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrStack, FrText } from "@feral-auth/vue-components";
import { saveFailureMessage } from "@/utils/save-failures";

/**
 * Asks before a map is deleted, saying that its plots are kept: deleting a
 * map takes its plots off it and deletes nothing else. A delete that fails
 * keeps the dialog open, and says why.
 */
export default {
  name: 'DeleteMapDialog',

  components: { FrAlert, FrBtn, FrDialog, FrStack, FrText },

  props: {
    // The map, with its plots
    map: {
      type: Object,
      required: true,
    },
    // Deletes the map; resolves once deleted, or rejects to keep the dialog open
    onSubmit: {
      type: Function,
      required: true,
    },
  },

  data() {
    return {
      open: false,
      deleting: false,
      deleteError: '',
    };
  },

  computed: {
    plotsKept() {
      const count = this.map.plots.length;
      if (count === 0) {
        return 'It has no plots on it.';
      }
      return count === 1
          ? 'Its plot is kept, free to place on another map.'
          : `Its ${count} plots are kept, free to place on another map.`;
    },
  },

  methods: {
    async confirm() {
      this.deleting = true;
      this.deleteError = '';
      try {
        await this.onSubmit();
        this.open = false;
      } catch (err) {
        this.deleteError = saveFailureMessage(err, "Couldn't delete. Try again.");
      } finally {
        this.deleting = false;
      }
    },
  },
}
</script>

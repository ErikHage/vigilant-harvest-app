<template>
  <fr-dialog
      v-model="open"
      title="Delete Map"
      cancel-text="Cancel"
      confirm-text="Delete"
      confirm-color="error"
      :confirm-loading="deleting"
      @cancel="deleteError = ''"
      @confirm="confirm"
  >
    <template #activator="{ props }">
      <fr-btn v-bind="props" color="error" variant="tonal" prepend-icon="mdi-delete">Delete</fr-btn>
    </template>

    <fr-alert v-if="deleteError" type="error" :text="deleteError" class="mb-4"/>
    <p class="delete-map-question mb-2">Delete the map "{{ map.name }}"?</p>
    <p class="delete-map-plots mb-2">{{ plotsKept }}</p>
    <p class="mb-0">This can't be undone.</p>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog } from "@feral-auth/vue-components";
import { saveFailureMessage } from "@/utils/save-failures";

/**
 * Asks before a map is deleted, saying that its plots are kept: deleting a
 * map takes its plots off it and deletes nothing else. A delete that fails
 * keeps the dialog open, and says why.
 */
export default {
  name: 'DeleteMapDialog',

  components: { FrAlert, FrBtn, FrDialog },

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

<template>
  <fr-dialog
      v-model="show"
      title="Plant Tags"
      subtitle="select plant tags"
      persistent
      confirm-text="Confirm"
      @confirm="handleSubmit"
  >
    <template #activator="{ props: activatorProps }">
      <fr-icon-btn v-bind="activatorProps" icon="mdi-pencil" label="Edit Tags" @click="show = true"/>
    </template>

    <!-- clearable: every tag can be toggled off -->
    <fr-chip-group v-model="selectedTags" :options="offeredTags" multiple clearable wrap/>
  </fr-dialog>
</template>

<script>
import { FrChipGroup, FrDialog, FrIconBtn } from "@feral-auth/vue-components";

// The tags every plant is offered
const commonTags = [
  'Container Friendly',
  'Cold Tolerant',
  'Determinate',
  'Indeterminate',
];

export default {
  name: "PlantTagsDialog",

  components: {
    FrChipGroup,
    FrDialog,
    FrIconBtn,
  },

  props: {
    onSubmit: {
      type: Function,
      required: true,
    },
    tags: {
      type: Array,
      default: () => [],
    },
  },

  data() {
    return {
      selectedTags: [],
      show: false,
    };
  },

  computed: {
    // The common tags, then the plant's others. The chip group drops a value
    // with no chip once any chip is toggled, so each of the plant's tags needs
    // one
    offeredTags() {
      return [...commonTags, ...this.tags.filter(tag => !commonTags.includes(tag))];
    },
  },

  methods: {
    handleSubmit() {
      this.onSubmit(this.selectedTags);
      this.show = false;
    },
  },

  mounted() {
    this.selectedTags = this.tags;
  },

  watch: {
    tags: {
      immediate: true,
      handler(selectedTags) {
        this.selectedTags = selectedTags;
      },
    },

    // each open starts from the plant's tags, so a cancelled toggle is gone
    show(open) {
      if (open) {
        this.selectedTags = [...this.tags];
      }
    },
  },
}
</script>

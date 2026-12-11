<template>
  <fr-dialog
      v-model="show"
      :title="title"
      :subtitle="subtitle"
      size="large"
      persistent
      confirm-text="Confirm"
      @confirm="handleSubmit"
  >
    <template #activator="{ props: activatorProps }">
      <fr-btn
          v-if="buttonText !== null"
          v-bind="activatorProps"
          size="small"
          color="contrast"
          :label="buttonText"
          @click="show = true"
      />
      <fr-icon-btn
          v-else
          v-bind="activatorProps"
          icon="mdi-pencil"
          :label="title ? `Edit ${title}` : 'Edit'"
          @click="show = true"
      />
    </template>

    <fr-textarea v-model="textValue" rows="5" auto-grow/>
  </fr-dialog>
</template>

<script>
import { FrBtn, FrDialog, FrIconBtn, FrTextarea } from "@feral-auth/vue-components";

export default {
  name: "TextBoxDialog",

  components: { FrBtn, FrDialog, FrIconBtn, FrTextarea },

  props: {
    buttonText: {
      type: String,
      default: () => null,
    },
    title: {
      type: String,
    },
    subtitle: {
      type: String,
    },
    value: {
      type: String,
      default: () => null,
    },
    onSubmit: {
      type: Function,
      required: true,
    },
  },

  data() {
    return {
      textValue: null,
      show: false,
    };
  },

  methods: {
    // FrDialog's Cancel closes it itself
    handleSubmit() {
      this.onSubmit(this.textValue);
      this.show = false;
    },
  },

  mounted() {
    this.textValue = this.value;
  },

  watch: {
    value: {
      immediate: true,
      handler(newTextValue) {
        this.textValue = newTextValue;
      },
    },

    // each open starts from the value given, so a cancelled edit is gone
    show(open) {
      if (open) {
        this.textValue = this.value;
      }
    },
  },
}
</script>
<template>
  <!-- Open while show is: the page closes it, on a confirm or onCancel. The listener makes show
       the one source, so Cancel alone doesn't close it -->
  <fr-dialog
      :model-value="showDialog"
      @update:model-value="() => {}"
      title="Carry nothing forward?"
      size="medium"
      persistent
      confirm-text="Create without plantings"
      confirm-color="warning"
      :confirm-disabled="!confirmed"
      @confirm="onConfirm"
      @cancel="onCancel"
  >
    <fr-stack>
      <fr-alert color="warning">
        No plantings will be carried into {{ plantingYear }}. Perennials planted in earlier years won't appear in it.
      </fr-alert>
      <fr-text>Type <strong>{{ phrase }}</strong> to create the year anyway.</fr-text>
      <fr-text-field v-model="typed" label="Confirmation" autocomplete="off"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrDialog, FrStack, FrText, FrTextField } from "@feral-auth/vue-components";

// Typed exactly: case and spaces count, so it can't be confirmed in passing
export const NO_CARRY_FORWARD_PHRASE = 'carry nothing forward';

export default {
  name: "NoCarryForwardDialog",

  components: { FrAlert, FrDialog, FrStack, FrText, FrTextField },

  props: {
    show: {
      type: Boolean,
      required: true,
    },
    plantingYear: {
      type: Number,
      default: null,
    },
    onConfirm: {
      type: Function,
      required: true,
    },
    onCancel: {
      type: Function,
      required: true,
    },
  },

  data() {
    return {
      showDialog: false,
      typed: '',
      phrase: NO_CARRY_FORWARD_PHRASE,
    };
  },

  computed: {
    confirmed() {
      return this.typed === NO_CARRY_FORWARD_PHRASE;
    },
  },

  watch: {
    show: {
      immediate: true,
      handler(newVal) {
        this.showDialog = newVal;
        // each opening starts empty
        if (newVal) {
          this.typed = '';
        }
      },
    },
  },
}
</script>

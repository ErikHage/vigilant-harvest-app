<template>
  <fr-dialog
      v-model="open"
      title="Create Map"
      persistent
      confirm-text="Create"
      :confirm-disabled="!isComplete"
      :confirm-loading="saving"
      @cancel="reset"
      @confirm="save"
  >
    <template #activator="{ props }">
      <fr-btn v-bind="props" icon="mdi-plus">Create Map</fr-btn>
    </template>

    <fr-alert v-if="saveError" color="danger" :text="saveError" class="mb-4"/>
    <!-- 1.x fields keep no room for a message, so the stack spaces them -->
    <fr-stack>
      <fr-text-field v-model="form.name" label="Name" :rules="[rules.name]"/>
      <fr-textarea v-model="form.description" label="Description" rows="2" auto-grow/>
      <fr-text-field
          v-model.number="form.lengthInInches"
          label="Length (inches)"
          type="number"
          min="1"
          :rules="[rules.size]"
          :hint="sizeHint(form.lengthInInches, 'west to east')"
          persistent-hint
      />
      <fr-text-field
          v-model.number="form.widthInInches"
          label="Width (inches)"
          type="number"
          min="1"
          :rules="[rules.size]"
          :hint="sizeHint(form.widthInInches, 'north to south')"
          persistent-hint
      />
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrStack, FrTextarea, FrTextField } from "@feral-auth/vue-components";
import { formatInches } from "@/utils/display";
import { hasText, isWholeNumber } from "@/utils/form-rules";
import { saveFailureMessage } from "@/utils/save-failures";

const emptyForm = () => ({
  name: '',
  description: '',
  lengthInInches: '',
  widthInInches: '',
});

/**
 * Creates an empty map: a name, an optional description, and a size in whole
 * inches, at least 1 each way, as the service requires. Each size shows in
 * feet and inches as it's typed. Create waits for all of them. A save that
 * fails keeps the dialog open, with what was entered, and says why.
 */
export default {
  name: 'CreateMapDialog',

  components: {
    FrAlert, FrBtn, FrDialog, FrStack, FrTextarea, FrTextField,
  },

  props: {
    // Saves the map; resolves once saved, or rejects to keep the dialog open
    onSubmit: {
      type: Function,
      required: true,
    },
  },

  data() {
    return {
      open: false,
      saving: false,
      saveError: '',
      form: emptyForm(),
      rules: {
        name: value => hasText(value) || 'A name is required',
        size: value => isWholeNumber(value, 1) || 'A whole number of inches, at least 1',
      },
    };
  },

  computed: {
    isComplete() {
      return hasText(this.form.name)
          && isWholeNumber(this.form.lengthInInches, 1)
          && isWholeNumber(this.form.widthInInches, 1);
    },
  },

  methods: {
    // The size in feet and inches, and which way it runs, once it's a size
    sizeHint(inches, direction) {
      return isWholeNumber(inches, 1) ? `${formatInches(Number(inches))}, ${direction}` : direction;
    },

    reset() {
      this.form = emptyForm();
      this.saveError = '';
    },

    async save() {
      this.saving = true;
      this.saveError = '';
      try {
        await this.onSubmit({
          name: this.form.name,
          // none, rather than blank
          description: hasText(this.form.description) ? this.form.description : null,
          lengthInInches: Number(this.form.lengthInInches),
          widthInInches: Number(this.form.widthInInches),
        });
        this.open = false;
        this.reset();
      } catch (err) {
        this.saveError = saveFailureMessage(err);
      } finally {
        this.saving = false;
      }
    },
  },
}
</script>

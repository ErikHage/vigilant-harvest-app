<template>
  <fr-dialog
      v-model="show"
      title="Add Category"
      size="small"
      persistent
      confirm-text="Create"
      :confirm-disabled="!canCreate"
      @confirm="handleSaveCategory"
      @cancel="handleOnCancel">
    <template #activator>
      <fr-btn icon="mdi-plus" @click="show = true">Add Category</fr-btn>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-text-field v-model="form.categoryName" label="Category Name"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrBtn, FrDialog, FrStack, FrTextField } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';
import { hasText } from '@/utils/form-rules';

export default {
  name: 'PlantCategoryAddDialog',

  components: { FrAlert, FrBtn, FrDialog, FrStack, FrTextField },

  props: {
    onSubmit: {
      type: Function,
    },
  },

  data() {
    return {
      show: false,
      saveError: '',
      form: {
        categoryName: '',
      },
    };
  },

  computed: {
    canCreate() {
      return hasText(this.form.categoryName);
    },
  },

  methods: {
    resetForm() {
      this.form = { categoryName: '' };
    },

    async handleSaveCategory() {
      this.saveError = '';
      try {
        await this.onSubmit({ categoryName: this.form.categoryName.trim() });
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.resetForm();
      this.show = false;
    },

    handleOnCancel() {
      this.saveError = '';
      this.resetForm();
      this.show = false;
    },
  },
};
</script>

<template>
  <fr-dialog
      v-model="show"
      title="Add Subcategory"
      size="small"
      persistent
      confirm-text="Add"
      :confirm-disabled="!canAdd"
      @confirm="handleSaveSubcategory"
      @cancel="handleOnCancel">
    <template #activator>
      <fr-icon-btn icon="mdi-plus" :label="`Add a subcategory to ${category.categoryName}`" @click="show = true"/>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <fr-text class="category">Category: <strong>{{ category.categoryName }}</strong></fr-text>
      <fr-text-field v-model="form.subcategoryName" label="Subcategory Name"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrDialog, FrIconBtn, FrStack, FrText, FrTextField } from "@feral-auth/vue-components";
import { saveFailureMessage } from '@/utils/save-failures';
import { hasText } from '@/utils/form-rules';

export default {
  name: 'PlantSubcategoryAddDialog',

  components: { FrAlert, FrDialog, FrIconBtn, FrStack, FrText, FrTextField },

  props: {
    category: {
      type: Object,
      required: true,
    },
    onSubmit: {
      type: Function,
    },
  },

  data() {
    return {
      show: false,
      saveError: '',
      form: {
        subcategoryName: '',
      },
    };
  },

  computed: {
    canAdd() {
      return hasText(this.form.subcategoryName);
    },
  },

  methods: {
    resetForm() {
      this.form = { subcategoryName: '' };
    },

    async handleSaveSubcategory() {
      this.saveError = '';
      try {
        await this.onSubmit({
          categoryId: this.category.categoryId,
          subcategoryName: this.form.subcategoryName.trim(),
        });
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

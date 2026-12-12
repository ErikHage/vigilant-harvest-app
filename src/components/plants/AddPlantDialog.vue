<template>
  <!-- Open while show is: the page closes it, on a save or onCancel. The
       listener makes show the one source, so Cancel alone doesn't close it -->
  <fr-dialog
      :model-value="show"
      @update:model-value="() => {}"
      title="Add Plant"
      size="large"
      persistent
      confirm-text="Create"
      :confirm-disabled="!canCreate"
      @cancel="handleOnCancel"
      @confirm="handleSavePlant"
  >
    <fr-alert v-if="saveError" color="danger" :text="saveError" class="mb-4"/>
    <!-- 1.x fields keep no room for a message, so the stack spaces them -->
    <fr-stack>
      <fr-text-field v-model="form.friendlyName" label="Name"/>
      <fr-select
          v-model="form.category"
          :options="categories"
          option-label="categoryName"
          option-value="categoryId"
          label="Category"
          return-object
          @update:model-value="clearSubcategory"
      />
      <fr-select
          v-model="form.subcategoryId"
          :options="subcategories"
          option-label="subcategoryName"
          option-value="subcategoryId"
          label="Subcategory"
          :disabled="form.category == null"
      />
      <fr-select v-model="form.lifespanType" :options="lifespanTypes" label="Lifespan Type"/>
      <fr-select
          v-model="form.defaultHarvestTypeId"
          :options="harvestTypes"
          option-label="harvestTypeName"
          option-value="harvestTypeId"
          label="Default Harvest Type"
      />
      <fr-textarea v-model="form.description" label="Description" rows="8"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrDialog, FrSelect, FrStack, FrTextarea, FrTextField } from '@feral-auth/vue-components';
import { saveFailureMessage } from '@/utils/save-failures';
import harvestUtils from "@/utils/harvest-utils";
import { hasText, isChosen } from '@/utils/form-rules';

export default {
  name: 'AddPlantDialog',

  components: { FrAlert, FrDialog, FrSelect, FrStack, FrTextarea, FrTextField },

  props: {
    show: {
      type: Boolean,
      required: true,
    },
    categories: {
      type: Array,
      default: () => [],
    },
    harvestTypes: {
      type: Array,
      default: () => [],
    },
    onSubmit: {
      type: Function,
    },
    onCancel: {
      type: Function,
    },
  },

  data() {
    return {
      saveError: '',
      form: {
        category: null,
        subcategoryId: null,
        friendlyName: '',
        lifespanType: null,
        description: '',
        defaultHarvestTypeId: harvestUtils.unspecifiedHarvestTypeId,
      },
      lifespanTypes: [
        'Annual',
        'Perennial',
        'Biennial',
        'Unknown',
      ],
    };
  },

  computed: {
    // what the service requires: a name and a subcategory
    canCreate() {
      return hasText(this.form.friendlyName) && isChosen(this.form.subcategoryId);
    },

    subcategories() {
      if (this.form.category != null) {
        return this.form.category.subcategories;
      }
      return [];
    }
  },

  methods: {
    clearSubcategory() {
      this.form.subcategoryId = null;
    },

    resetForm() {
      this.form = {
        category: null,
        subcategoryId: null,
        friendlyName: '',
        lifespanType: null,
        description: '',
        defaultHarvestTypeId: harvestUtils.unspecifiedHarvestTypeId,
      };
    },

    async handleSavePlant() {
      this.saveError = '';
      try {
        await this.onSubmit({
          subcategoryId: this.form.subcategoryId,
          friendlyName: this.form.friendlyName,
          lifespanType: this.form.lifespanType,
          description: this.form.description,
          harvesting: {
            defaultHarvestTypeId: this.form.defaultHarvestTypeId ?? harvestUtils.unspecifiedHarvestTypeId,
          },
        });
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.resetForm();
    },

    handleOnCancel() {
      this.saveError = '';
      this.resetForm();
      this.onCancel();
    },
  },
}
</script>

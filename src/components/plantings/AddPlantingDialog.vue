<template>
  <!-- Open while show is: the page closes it, on a save or onCancel. The
       listener makes show the one source, so Cancel alone doesn't close it -->
  <fr-dialog
      :model-value="show"
      @update:model-value="() => {}"
      title="Add Planting"
      size="small"
      persistent
      confirm-text="Create"
      :confirm-disabled="!canCreate"
      @cancel="handleOnCancel"
      @confirm="handleSavePlanting"
  >
    <fr-alert v-if="saveError" color="danger" :text="saveError" class="mb-4"/>
    <fr-stack>
      <fr-text-field v-model="planting.name" label="Name"/>
      <fr-autocomplete
          v-model="planting.plantId"
          :options="sortedPlants"
          option-label="friendlyName"
          option-value="plantId"
          label="Select Plant"
          clearable
      />
      <fr-text-field v-model.number="planting.leadTimeWeeks" type="number" label="Indoor Sow Lead Time (weeks)"/>
      <fr-text-field v-model="planting.seedSource" label="Seed Source"/>
      <fr-text-field v-model="planting.lotNumber" label="Lot#"/>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import { FrAlert, FrAutocomplete, FrDialog, FrStack, FrTextField } from '@feral-auth/vue-components';
import { saveFailureMessage } from '@/utils/save-failures';
import sorting from "@/utils/sorting";
import { hasText, isChosen } from '@/utils/form-rules';

export default {
  name: "AddPlantingDialog",

  components: {
    FrAlert,
    FrAutocomplete,
    FrDialog,
    FrStack,
    FrTextField,
  },

  props: {
    show: Boolean,
    plants: Array,
    onSubmit: Function,
    onCancel: Function,
  },

  data() {
    return {
      saveError: '',
      planting: {
        name: '',
        plantId: null,
        leadTimeWeeks: null,
        seedSource: null,
        lotNumber: null,
      },
    };
  },

  computed: {
    // what the service requires: a name and a plant
    canCreate() {
      return hasText(this.planting.name) && isChosen(this.planting.plantId);
    },

    sortedPlants() {
      return [...this.plants].sort(sorting.sortByFriendlyName);
    }
  },

  methods: {
    resetForm() {
      this.planting = {
        name: '',
        plantId: null,
        leadTimeWeeks: null,
        seedSource: null,
        lotNumber: null,
      };
    },

    async handleSavePlanting() {
      this.saveError = '';
      try {
        await this.onSubmit(this.planting);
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

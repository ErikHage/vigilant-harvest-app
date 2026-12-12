<template>
  <fr-stack>
    <fr-table height="50vh">
      <thead>
      <tr>
        <th>
          <fr-inline gap="small">
            Name
            <fr-icon-btn
                :icon="nameSortIcon"
                label="Sort by Name"
                :color="getSortIconColor('friendlyName')"
                @click="sortByProperty('friendlyName')"
            />
          </fr-inline>
        </th>
        <th>
          <fr-inline gap="small">
            Category
            <fr-icon-btn
                :icon="categorySortIcon"
                label="Sort by Category"
                :color="getSortIconColor('category')"
                @click="sortByProperty('category')"
            />
          </fr-inline>
        </th>
        <th>
          <fr-inline gap="small">
            Subcategory
            <fr-icon-btn
                :icon="subcategorySortIcon"
                label="Sort by Subcategory"
                :color="getSortIconColor('subcategory')"
                @click="sortByProperty('subcategory')"
            />
          </fr-inline>
        </th>
        <th>
          <fr-inline gap="small">
            Default Harvest Type
            <fr-icon-btn
                :icon="harvestTypeSortIcon"
                label="Sort by Default Harvest Type"
                :color="getSortIconColor('harvesting.defaultHarvestType')"
                @click="sortByProperty('harvesting.defaultHarvestType')"
            />
          </fr-inline>
        </th>
        <th></th>
      </tr>
      </thead>
      <tbody>
      <tr v-for="item in filteredPlants" :key="item.plantId">
        <td>{{ item.friendlyName }}</td>
        <td>{{ item.category }}</td>
        <td>{{ item.subcategory }}</td>
        <td>{{ item.harvesting?.defaultHarvestType }}</td>
        <td>
          <fr-inline gap="small">
            <fr-icon-btn icon="mdi-magnify" :label="`Open ${item.friendlyName}`" @click="onViewClicked(item)"/>
            <fr-icon-btn icon="mdi-pencil" :label="`Edit ${item.friendlyName}`" @click="onEditClicked(item)"/>
          </fr-inline>
        </td>
      </tr>
      </tbody>
    </fr-table>
    <fr-text>{{ filteredPlants.length }} of {{ plants.length }} plants</fr-text>
  </fr-stack>
</template>

<script>
import { FrIconBtn, FrInline, FrStack, FrTable, FrText } from '@feral-auth/vue-components';
import sorting from '@/utils/sorting';
import { matchesAny } from '@/utils/filtering';

export default {
  name: 'PlantsTable',

  components: { FrIconBtn, FrInline, FrStack, FrTable, FrText },

  props: {
    plants: {
      type: Array,
    },
    filter: {
      type: String,
    },
    onViewClicked: {
      type: Function,
    },
    onEditClicked: {
      type: Function,
    },
  },

  data() {
    return {
      sortingField: 'friendlyName',
    };
  },

  computed: {
    filteredPlants() {
      let filtered = this.plants;
      if (this.filter) {
        filtered = this.plants.filter(plant =>
            matchesAny(this.filter, plant.friendlyName, plant.category, plant.subcategory));
      }
      // a copy: the plants are the store's list
      return [...filtered].sort(sorting.byProperty(this.sortingField));
    },

    nameSortIcon() {
      if (this.sortingField === '-friendlyName') {
        return 'mdi-sort-descending';
      }
      if (this.sortingField === 'friendlyName') {
        return 'mdi-sort-ascending';
      }
      return 'mdi-sort';
    },

    categorySortIcon() {
      if (this.sortingField === '-category') {
        return 'mdi-sort-descending';
      }
      if (this.sortingField === 'category') {
        return 'mdi-sort-ascending';
      }
      return 'mdi-sort';
    },

    subcategorySortIcon() {
      if (this.sortingField === '-subcategory') {
        return 'mdi-sort-descending';
      }
      if (this.sortingField === 'subcategory') {
        return 'mdi-sort-ascending';
      }
      return 'mdi-sort';
    },

    harvestTypeSortIcon() {
      if (this.sortingField === '-harvesting.defaultHarvestType') {
        return 'mdi-sort-descending';
      }
      if (this.sortingField === 'harvesting.defaultHarvestType') {
        return 'mdi-sort-ascending';
      }
      return 'mdi-sort';
    },
  },

  methods: {
    sortByProperty(property) {
      if (this.sortingField === property) {
        this.sortingField = '-' + this.sortingField;
      } else {
        this.sortingField = property;
      }
    },


    getSortIconColor(property) {
      const activeField = this.sortingField.replace(/^-/, '');
      return activeField === property ? 'primary' : 'neutral';
    }
  },
}
</script>

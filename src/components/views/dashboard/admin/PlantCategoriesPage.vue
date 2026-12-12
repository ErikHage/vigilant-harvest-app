<template>
  <fr-page v-if="categories != null" title="Plant Categories">
    <load-errors :messages="[categoriesLoadError]"/>

    <fr-card>
      <fr-stack>
        <fr-inline>
          <fr-text-field v-model="filter" icon="mdi-magnify" label="Filter categories" clearable/>
          <plant-category-add-dialog :on-submit="addCategory"/>
        </fr-inline>

        <fr-table>
          <thead>
          <tr>
            <th style="width: 220px">
              <fr-inline gap="small">
                Category
                <fr-icon-btn
                    :icon="sortIcon('categoryName')"
                    label="Sort by Category"
                    :color="getSortIconColor('categoryName')"
                    @click="sortByProperty('categoryName')"
                />
              </fr-inline>
            </th>
            <th>Subcategories</th>
            <th style="width: 80px"></th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="category in filteredCategories" :key="category.categoryId">
            <td><fr-text variant="inherit" weight="medium">{{ category.categoryName }}</fr-text></td>
            <td>
              <fr-inline gap="small" wrap>
                <fr-chip
                    v-for="sub in category.subcategories"
                    :key="sub.subcategoryId"
                    class="subcategory"
                    size="small"
                    color="blue"
                    :label="sub.subcategoryName"
                />
              </fr-inline>
            </td>
            <td>
              <plant-subcategory-add-dialog :category="category" :on-submit="addSubcategory"/>
            </td>
          </tr>
          <tr v-if="filteredCategories.length === 0">
            <td colspan="3"><fr-text variant="inherit" align="center" muted>No categories found</fr-text></td>
          </tr>
          </tbody>
        </fr-table>
        <fr-text variant="body2" muted class="count">
          {{ filteredCategories.length }} of {{ categories.length }} categories
        </fr-text>
      </fr-stack>
    </fr-card>
  </fr-page>
</template>

<script>
import { mapActions, mapState } from 'pinia';
import { usePlantsStore } from '@/store';
import LoadErrors from '@/components/utils/LoadErrors.vue';
import {
  FrCard, FrChip, FrIconBtn, FrInline, FrPage, FrStack, FrTable, FrText, FrTextField,
} from "@feral-auth/vue-components";
import PlantCategoryAddDialog from "@/components/admin/PlantCategoryAddDialog.vue";
import PlantSubcategoryAddDialog from "@/components/admin/PlantSubcategoryAddDialog.vue";
import sorting from '@/utils/sorting';
import { matchesAny } from '@/utils/filtering';

export default {
  name: 'PlantCategoriesPage',

  components: {
    PlantSubcategoryAddDialog,
    FrCard, FrChip, FrIconBtn, FrInline, FrPage, FrStack, FrTable, FrText, FrTextField,
    LoadErrors,
    PlantCategoryAddDialog,
  },

  data() {
    return {
      filter: '',
      sortingField: 'categoryName',
    };
  },

  computed: {
    ...mapState(usePlantsStore, {
      categories: 'categories',
      categoriesLoadError: 'categoriesLoadError',
    }),

    filteredCategories() {
      let result = this.categories;
      if (this.filter) {
        result = result.filter(c =>
            matchesAny(this.filter, c.categoryName, ...c.subcategories.map(s => s.subcategoryName)));
      }
      return [...result].sort(sorting.byProperty(this.sortingField));
    },
  },

  methods: {
    ...mapActions(usePlantsStore, [
      'fetchPlantCategories',
      'createCategory',
      'createSubcategory',
    ]),

    async refreshData() {
      await this.fetchPlantCategories();
    },

    async addCategory(category) {
      await this.createCategory(category);
      await this.refreshData();
    },

    async addSubcategory(subcategory) {
      await this.createSubcategory(subcategory);
      await this.refreshData();
    },

    sortByProperty(property) {
      if (this.sortingField === property) {
        this.sortingField = '-' + property;
      } else {
        this.sortingField = property;
      }
    },

    sortIcon(property) {
      if (this.sortingField === `-${property}`) return 'mdi-sort-descending';
      if (this.sortingField === property) return 'mdi-sort-ascending';
      return 'mdi-sort';
    },

    getSortIconColor(property) {
      const activeField = this.sortingField.replace(/^-/, '');
      return activeField === property ? 'primary' : 'neutral';
    },

  },

  mounted() {
    this.refreshData();
  },
};
</script>

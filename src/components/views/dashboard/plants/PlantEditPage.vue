<template>
  <fr-page :title="plant?.friendlyName">
    <template v-if="plant" #actions>
      <fr-btn :disabled="!updateButtonEnabled" @click="updatePlant">Update</fr-btn>
      <fr-btn color="warning" :disabled="!updateButtonEnabled" @click="refreshData">Reset</fr-btn>
    </template>

    <!-- outside the v-if="plant", so a plant that fails to load says so -->
    <load-errors :messages="loadErrors"/>

    <fr-inline v-if="loading" justify="center">
      <fr-spinner size="x-large"/>
    </fr-inline>

    <fr-stack v-if="plant">
      <!-- The category as the card's subtitle: FrPage has no subtitle (see the details page) -->
      <fr-card :subtitle="plant.category">
        <fr-stack>
          <fr-text-field :model-value="plantId" label="Id" disabled/>
          <fr-text-field :model-value="createdAt" label="Created At" disabled/>
          <fr-text-field :model-value="lastModifiedAt" label="Last Updated" disabled/>
            <fr-field-group label="Description">
              <fr-inline align="start">
                <text-box-dialog title="Description"
                                 subtitle="describe the plant"
                                 :on-submit="updateDescription"
                                 :value="plantCopy.description"/>
                <fr-text class="respect-formatting">{{ plantCopy.description }}</fr-text>
              </fr-inline>
            </fr-field-group>
        </fr-stack>
      </fr-card>

      <fr-grid :max-columns="2" align="start">
        <fr-card title="Details" :heading-level="2">
          <fr-stack>
            <fr-text-field v-model="plantCopy.friendlyName" label="Name"/>
            <fr-select
                v-model="selectedCategory"
                :options="categories"
                option-label="categoryName"
                option-value="categoryId"
                label="Category"
                return-object
                @update:model-value="clearSubcategory"
            />
            <fr-select
                v-model="selectedSubcategoryId"
                :options="subcategories"
                option-label="subcategoryName"
                option-value="subcategoryId"
                label="Subcategory"
                :disabled="selectedCategory == null"
            />
            <fr-select v-model="plantCopy.lifespanType" :options="lifespanTypes" label="Lifespan Type"/>
            <fr-field-group label="Tags">
              <fr-inline wrap>
                <plant-tags-dialog :on-submit="updateTags" :tags="plantCopy.tags"/>
                <fr-chip v-for="tag in plantCopy.tags" :key="tag" :label="tag"/>
              </fr-inline>
            </fr-field-group>
          </fr-stack>
        </fr-card>

        <fr-card title="Schedules" :heading-level="2">
          <template #header-end>
            <manage-plant-schedules-dialog
                :assigned-schedules="plant.activitySchedules"
                :plant-name="plant.friendlyName"
                :on-submit="onUpdatePlantScheduleAssignment"/>
          </template>
          <fr-surface class="schedule-list" padding="small" bordered>
            <fr-stack gap="small" align="start">
              <fr-btn
                  v-for="schedule in plant.activitySchedules"
                  :key="schedule.activityScheduleId"
                  variant="text"
                  @click="onClickSchedule(schedule.activityScheduleId)"
              >{{ schedule.name }}</fr-btn>
            </fr-stack>
          </fr-surface>
        </fr-card>

        <fr-card title="Sowing" :heading-level="2">
          <fr-stack>
            <fr-text-field v-model="plantCopy.sowing.indoor" label="Indoor Sow"/>
            <fr-text-field v-model="plantCopy.sowing.direct" label="Direct Sow"/>
            <fr-text-field v-model="plantCopy.sowing.germinationDaysRange" label="Germination Days"/>
            <fr-text-field v-model="plantCopy.sowing.germinationTempRange" label="Germination Temp"/>
            <fr-field-group label="Notes">
              <fr-inline align="start">
                <text-box-dialog title="Sowing Notes"
                                 subtitle="Notes about sowing seeds"
                                 :on-submit="updateSowingNotes"
                                 :value="plantCopy.sowing.sowingNotes"/>
                <fr-text class="respect-formatting">{{ plantCopy.sowing.sowingNotes }}</fr-text>
              </fr-inline>
            </fr-field-group>
          </fr-stack>
        </fr-card>

        <fr-card title="Planting" :heading-level="2">
          <fr-stack>
            <fr-text-field v-model.number="plantCopy.planting.depthInInches" type="number" label="Planting Depth (in.)"/>
            <fr-text-field v-model.number="plantCopy.planting.plantSpacingInches" type="number" label="Plant Spacing (in.)"/>
            <fr-text-field v-model.number="plantCopy.planting.rowSpacingInches" type="number" label="Row Spacing (in.)"/>
            <fr-field-group label="Instructions">
              <fr-inline align="start">
                <text-box-dialog title="Planting Instructions"
                                 subtitle="describe the planting procedure"
                                 :on-submit="updatePlantingInstructions"
                                 :value="plantCopy.planting.instructions"/>
                <fr-text class="respect-formatting">{{ plantCopy.planting.instructions }}</fr-text>
              </fr-inline>
            </fr-field-group>
          </fr-stack>
        </fr-card>

        <fr-card title="Growing" :heading-level="2">
          <fr-stack>
            <fr-select v-model="plantCopy.growing.requiredSun" :options="sunOptions" label="Required Sun"/>
            <fr-text-field v-model.number="plantCopy.growing.daysToMaturity" type="number" label="Days to Maturity"/>
            <fr-inline>
              <fr-checkbox v-model="plantCopy.growing.isClimbing" label="Is Climbing"/>
              <fr-text-field
                  v-if="plantCopy.growing.isClimbing"
                  v-model.number="plantCopy.growing.climbingHeightFeet"
                  type="number"
                  label="Climbing Height (ft.)"
              />
            </fr-inline>
            <fr-text-field v-model="plantCopy.growing.plantSize" label="Plant Size"/>
            <fr-field-group label="Notes">
              <fr-inline align="start">
                <text-box-dialog title="Growing Notes"
                                 subtitle="Notes about growing the plant"
                                 :on-submit="updateGrowingNotes"
                                 :value="plantCopy.growing.growingNotes"/>
                <fr-text class="respect-formatting">{{ plantCopy.growing.growingNotes }}</fr-text>
              </fr-inline>
            </fr-field-group>
          </fr-stack>
        </fr-card>

        <fr-card title="Harvesting" :heading-level="2">
          <fr-stack>
            <fr-select
                v-model="selectedHarvestTypeId"
                :options="harvestTypes"
                option-label="harvestTypeName"
                option-value="harvestTypeId"
                label="Default Harvest Type"
                hint="Applies to future harvests. Existing harvests keep the type they were recorded with."
                persistent-hint
            />
            <fr-text-field v-model="plantCopy.harvesting.fruitSize" label="Fruit Size"/>
            <fr-text-field v-model="plantCopy.harvesting.shelfStability" label="Shelf Stability"/>
            <fr-field-group label="Instructions">
              <fr-inline align="start">
                <text-box-dialog title="Harvesting Instructions"
                                 subtitle="describe the harvesting"
                                 :on-submit="updateHarvestingInstructions"
                                 :value="plantCopy.harvesting.harvestInstructions"/>
                <fr-text class="respect-formatting">{{ plantCopy.harvesting.harvestInstructions }}</fr-text>
              </fr-inline>
            </fr-field-group>
          </fr-stack>
        </fr-card>

        <fr-card title="Taxonomy" :heading-level="2">
          <fr-stack>
            <fr-text-field v-model="plantCopy.taxonomy.family" label="Family"/>
            <fr-text-field v-model="plantCopy.taxonomy.genus" label="Genus"/>
            <fr-text-field v-model="plantCopy.taxonomy.species" label="Species"/>
            <fr-text-field v-model="plantCopy.taxonomy.cultivar" label="Cultivar"/>
          </fr-stack>
        </fr-card>
      </fr-grid>
    </fr-stack>
  </fr-page>
</template>

<script>
import {mapActions, mapState} from "pinia";
import {useActivitySchedulesStore, usePlantsStore} from "@/store";
import { notify } from "@/store/notifications";
import {
  FrBtn,
  FrCard,
  FrCheckbox,
  FrChip,
  FrFieldGroup,
  FrGrid,
  FrInline,
  FrPage,
  FrSelect,
  FrSpinner,
  FrStack,
  FrSurface,
  FrText,
  FrTextField,
} from "@feral-auth/vue-components";
import LoadErrors from "@/components/utils/LoadErrors.vue";
import TextBoxDialog from "@/components/utils/TextBoxDialog.vue";
import PlantTagsDialog from "@/components/plants/PlantTagsDialog.vue";
import ManagePlantSchedulesDialog from "@/components/plants/ManagePlantSchedulesDialog.vue";
import harvestUtils from "@/utils/harvest-utils";

export default {
  name: "PlantEditPage",

  components: {
    ManagePlantSchedulesDialog,
    PlantTagsDialog,
    TextBoxDialog,
    LoadErrors,
    FrBtn,
    FrCard,
    FrCheckbox,
    FrChip,
    FrFieldGroup,
    FrGrid,
    FrInline,
    FrPage,
    FrSelect,
    FrSpinner,
    FrStack,
    FrSurface,
    FrText,
    FrTextField,
  },

  data() {
    return {
      sunOptions: [
        'Full Sun (>= 6 hours)',
        'Part Sun (4-6 hours)',
        'Part Shade (2-4 hours)',
        'Full Shade (< 2 hours)',
      ],
      lifespanTypes: [
        'Annual',
        'Perennial',
        'Biennial',
        'Unknown',
      ],
      plantCopy: {
        taxonomy: {},
        sowing: {},
        planting: {},
        growing: {},
        harvesting: {},
      },
      selectedCategory: null,
      selectedSubcategoryId: null,
      selectedHarvestTypeId: null,
    };
  },

  computed: {
    loadErrors() {
      return [
        usePlantsStore().plantLoadError,
        usePlantsStore().categoriesLoadError,
        usePlantsStore().harvestTypesLoadError,
        useActivitySchedulesStore().schedulesLoadError,
      ];
    },

    ...mapState(usePlantsStore, {
      plantsById: 'plantsById',
      categories: 'categories',
      harvestTypes: 'harvestTypes',
      loading: 'loading',
    }),

    plantId() {
      return this.$route.params.plantId;
    },

    plant() {
      return this.plantsById ? this.plantsById[this.plantId] : null;
    },

    createdAt() {
      return this.plantCopy ? new Date(this.plantCopy.dateCreated).toLocaleString() : '--';
    },

    lastModifiedAt() {
      return this.plantCopy ? new Date(this.plantCopy.dateModified).toLocaleString() : '--';
    },

    subcategories() {
      if (this.selectedCategory != null) {
        return this.selectedCategory.subcategories;
      }
      return [];
    },

    updateButtonEnabled() {
      return this.textFieldEdited(this.plant.friendlyName, this.plantCopy.friendlyName)
          || this.textFieldEdited(this.plant.lifespanType, this.plantCopy.lifespanType)
          || this.plant.subcategoryId !== this.selectedSubcategoryId
          || this.textFieldEdited(this.plant.description, this.plantCopy.description)
          || this.plant.tags?.join(",") !== this.plantCopy.tags?.join(",")
          || this.textFieldEdited(this.plant.taxonomy.family, this.plantCopy.taxonomy.family)
          || this.textFieldEdited(this.plant.taxonomy.genus, this.plantCopy.taxonomy.genus)
          || this.textFieldEdited(this.plant.taxonomy.species, this.plantCopy.taxonomy.species)
          || this.textFieldEdited(this.plant.taxonomy.cultivar, this.plantCopy.taxonomy.cultivar)
          || this.textFieldEdited(this.plant.sowing.indoor, this.plantCopy.sowing.indoor)
          || this.textFieldEdited(this.plant.sowing.direct, this.plantCopy.sowing.direct)
          || this.textFieldEdited(this.plant.sowing.germinationDaysRange, this.plantCopy.sowing.germinationDaysRange)
          || this.textFieldEdited(this.plant.sowing.germinationTempRange, this.plantCopy.sowing.germinationTempRange)
          || this.textFieldEdited(this.plant.sowing.sowingNotes, this.plantCopy.sowing.sowingNotes)
          || this.plant.planting.depthInInches !== this.plantCopy.planting.depthInInches
          || this.plant.planting.plantSpacingInches !== this.plantCopy.planting.plantSpacingInches
          || this.plant.planting.rowSpacingInches !== this.plantCopy.planting.rowSpacingInches
          || this.textFieldEdited(this.plant.planting.instructions, this.plantCopy.planting.instructions)
          || this.textFieldEdited(this.plant.growing.requiredSun, this.plantCopy.growing.requiredSun)
          || this.plant.growing.daysToMaturity !== this.plantCopy.growing.daysToMaturity
          || this.plant.growing.isClimbing !== this.plantCopy.growing.isClimbing
          || this.plant.growing.climbingHeightFeet !== this.plantCopy.growing.climbingHeightFeet
          || this.textFieldEdited(this.plant.growing.plantSize, this.plantCopy.growing.plantSize)
          || this.textFieldEdited(this.plant.growing.growingNotes, this.plantCopy.growing.growingNotes)
          || this.textFieldEdited(this.plant.harvesting.fruitSize, this.plantCopy.harvesting.fruitSize)
          || this.textFieldEdited(this.plant.harvesting.shelfStability, this.plantCopy.harvesting.shelfStability)
          || this.textFieldEdited(this.plant.harvesting.harvestInstructions, this.plantCopy.harvesting.harvestInstructions)
          || this.plantHarvestTypeId !== this.selectedHarvestTypeId;
    },

    plantHarvestTypeId() {
      return this.plant.harvesting.defaultHarvestTypeId ?? harvestUtils.unspecifiedHarvestTypeId;
    },
  },

  methods: {
    ...mapActions(usePlantsStore, [
      'fetchPlantById',
      'fetchPlantCategories',
      'fetchHarvestTypes',
      'upsertPlant',
      'updatePlantScheduleAssignment',
    ]),

    async refreshData() {
      await this.fetchPlantById(this.plantId);
      await this.fetchPlantCategories();
      await this.fetchHarvestTypes();

      const plant = this.plantsById[this.plantId];
      if (!plant) {
        // not found, or not loaded: the plant's load error says which
        return;
      }
      this.plantCopy = JSON.parse(JSON.stringify(plant));
      this.selectedSubcategoryId = this.plantCopy.subcategoryId;
      this.selectedHarvestTypeId = this.plantCopy.harvesting?.defaultHarvestTypeId ?? harvestUtils.unspecifiedHarvestTypeId;
      this.selectedCategory = this.categories.find(category =>
          category.subcategories.some(sub => sub.subcategoryId === this.selectedSubcategoryId)
      );
    },

    clearSubcategory() {
      this.selectedSubcategoryId = null;
    },

    updateDescription(description) {
      this.plantCopy.description = description;
    },

    updateSowingNotes(notes) {
      this.plantCopy.sowing.sowingNotes = notes;
    },

    updatePlantingInstructions(instructions) {
      this.plantCopy.planting.instructions = instructions;
    },

    updateGrowingNotes(notes) {
      this.plantCopy.growing.growingNotes = notes;
    },

    updateHarvestingInstructions(instructions) {
      this.plantCopy.harvesting.harvestInstructions = instructions;
    },

    updateTags(tags) {
      this.plantCopy.tags = [ ...tags, ];
    },

    async updatePlant() {
      // A failed save keeps the edits, to fix and save again; the store's toast says why
      const success = await this.upsertPlant({
        plantId: this.plantCopy.plantId,
        subcategoryId: this.selectedSubcategoryId,
        friendlyName: this.sanitize(this.plantCopy.friendlyName),
        lifespanType: this.sanitize(this.plantCopy.lifespanType),
        tags: this.plantCopy.tags,
        description: this.sanitize(this.plantCopy.description),
        taxonomy: {
          family: this.sanitize(this.plantCopy.taxonomy.family),
          genus: this.sanitize(this.plantCopy.taxonomy.genus),
          species: this.sanitize(this.plantCopy.taxonomy.species),
          cultivar: this.sanitize(this.plantCopy.taxonomy.cultivar),
        },
        sowing: {
          indoor: this.sanitize(this.plantCopy.sowing.indoor),
          direct: this.sanitize(this.plantCopy.sowing.direct),
          germinationDaysRange: this.sanitize(this.plantCopy.sowing.germinationDaysRange),
          germinationTempRange: this.sanitize(this.plantCopy.sowing.germinationTempRange),
          sowingNotes: this.sanitize(this.plantCopy.sowing.sowingNotes),
        },
        planting: {
          depthInInches: this.plantCopy.planting.depthInInches,
          plantSpacingInches: this.plantCopy.planting.plantSpacingInches,
          rowSpacingInches: this.plantCopy.planting.rowSpacingInches,
          instructions: this.sanitize(this.plantCopy.planting.instructions),
        },
        growing: {
          requiredSun: this.sanitize(this.plantCopy.growing.requiredSun),
          daysToMaturity: this.plantCopy.growing.daysToMaturity,
          isClimbing: this.plantCopy.growing.isClimbing,
          climbingHeightFeet: this.plantCopy.growing.climbingHeightFeet,
          plantSize: this.sanitize(this.plantCopy.growing.plantSize),
          growingNotes: this.sanitize(this.plantCopy.growing.growingNotes),
        },
        harvesting: {
          // PUT /plants is a full upsert and the service defaults a missing id to "unspecified",
          // so this must always be sent or every save wipes the plant's harvest type
          defaultHarvestTypeId: this.selectedHarvestTypeId ?? harvestUtils.unspecifiedHarvestTypeId,
          fruitSize: this.sanitize(this.plantCopy.harvesting.fruitSize),
          shelfStability: this.sanitize(this.plantCopy.harvesting.shelfStability),
          harvestInstructions: this.sanitize(this.plantCopy.harvesting.harvestInstructions),
        },
      }).then(() => true, () => false);

      if (success) {
        await this.refreshData();

        notify('success', 'Updated successfully!');
      }
    },

    textFieldEdited(originalValue, currentValue) {
      return originalValue !== this.sanitize(currentValue);
    },

    sanitize(value) {
      if (value === null) {
        return null;
      }
      return value?.trim();
    },

    onClickSchedule(activityScheduleId) {
      this.$router.push({
        name: 'ActivityScheduleDetailsPage',
        params: {
          activityScheduleId,
        },
      });
    },

    async onUpdatePlantScheduleAssignment(addedScheduleIds, removedScheduleIds) {
      await this.updatePlantScheduleAssignment(this.plantId, {
        assign: addedScheduleIds,
        unassign: removedScheduleIds,
      });
      // the plant alone, for its schedules: the form keeps its unsaved edits
      await this.fetchPlantById(this.plantId);
    },
  },

  mounted() {
    this.refreshData();
  },
}
</script>

<style scoped>
.respect-formatting {
  white-space: pre-wrap;
}

.schedule-list {
  height: 30vh;
}
</style>

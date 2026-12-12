<template>
  <fr-dialog
      v-model="show"
      title="Manage Schedules"
      :subtitle="plantName"
      size="large"
      persistent
      confirm-text="Save"
      :confirm-disabled="schedulesToAdd.length === 0 && schedulesToRemove.length === 0"
      @confirm="handleSubmit"
      @cancel="handleCancel"
  >
    <template #activator="{ props: activatorProps }">
      <fr-icon-btn v-bind="activatorProps" icon="mdi-pencil" label="Manage Schedules" @click="show = true"/>
    </template>

    <fr-stack>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>

      <fr-list class="assigned-schedules" padding="none">
        <fr-list-header title="Assigned schedules"/>
        <fr-list-item v-if="workingSchedules.length === 0" title="No schedules currently assigned" dimmed/>
        <fr-list-item v-for="item in workingSchedules" :key="item.activityScheduleId">
          <template #title>
            <fr-text variant="inherit" :color="item.pendingRemove ? 'danger' : undefined"
                     :class="{ 'pending-remove': item.pendingRemove }">{{ item.name }}</fr-text>
          </template>
          <template #subtitle>
            <fr-text variant="inherit" :color="item.pendingRemove ? 'danger' : undefined"
                     :class="{ 'pending-remove': item.pendingRemove }">{{ item.description }}</fr-text>
          </template>
          <template #append>
            <fr-icon-btn
                v-if="!item.pendingRemove"
                icon="mdi-delete"
                :label="`Remove ${item.name}`"
                color="danger"
                @click="markForRemoval(item)"
            />
            <fr-icon-btn v-else icon="mdi-close" :label="`Keep ${item.name}`" @click="cancelRemoval(item)"/>
          </template>
        </fr-list-item>
      </fr-list>

      <fr-divider>Add a schedule</fr-divider>

      <!-- end: the button lines up with the field, under its label -->
      <fr-inline align="end">
        <fr-select
            v-model="selectedToAdd"
            :options="addableSchedules"
            option-label="name"
            option-value="activitySchedule"
            label="Select schedule"
            clearable
            return-object
        />
        <fr-btn :disabled="!selectedToAdd" @click="addSchedule">Add</fr-btn>
      </fr-inline>

      <fr-list v-if="schedulesToAdd.length > 0" class="pending-schedules" padding="none">
        <fr-list-header title="Pending addition"/>
        <fr-list-item v-for="item in schedulesToAdd" :key="item.activityScheduleId">
          <template #title>
            <fr-text variant="inherit" color="primary">{{ item.name }}</fr-text>
          </template>
          <template #subtitle>
            <fr-text variant="inherit" color="primary">{{ item.description }}</fr-text>
          </template>
          <template #append>
            <fr-icon-btn icon="mdi-close" :label="`Don't add ${item.name}`" @click="cancelAdd(item)"/>
          </template>
        </fr-list-item>
      </fr-list>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import {
  FrAlert,
  FrBtn,
  FrDialog,
  FrDivider,
  FrIconBtn,
  FrInline,
  FrList,
  FrListHeader,
  FrListItem,
  FrSelect,
  FrStack,
  FrText,
} from '@feral-auth/vue-components';
import { saveFailureMessage } from '@/utils/save-failures';
import {mapActions, mapState} from "pinia";
import {useActivitySchedulesStore} from "@/store";

export default {
  name: 'ManagePlantSchedulesDialog',

  components: {
    FrAlert,
    FrBtn,
    FrDialog,
    FrDivider,
    FrIconBtn,
    FrInline,
    FrList,
    FrListHeader,
    FrListItem,
    FrSelect,
    FrStack,
    FrText,
  },

  props: {
    plantName: {
      type: String,
      required: true,
    },
    assignedSchedules: {
      type: Array,
      required: true,
    },
    onSubmit: {
      type: Function,
      default: () => {},
    },
  },

  data() {
    return {
      show: false,
      saveError: '',
      workingSchedules: [],
      schedulesToAdd: [],
      selectedToAdd: null,
    };
  },

  computed: {
    ...mapState(useActivitySchedulesStore, {
      schedules: 'schedules',
    }),

    schedulesToRemove() {
      return this.workingSchedules.filter(s => s.pendingRemove);
    },

    assignedAndPendingIds() {
      const assignedIds = this.workingSchedules.map(s => s.activityScheduleId);
      const pendingIds  = this.schedulesToAdd.map(s => s.activityScheduleId);
      return new Set([...assignedIds, ...pendingIds]);
    },

    addableSchedules() {
      return this.schedules.filter(s => !this.assignedAndPendingIds.has(s.activityScheduleId));
    },
  },

  methods: {
    ...mapActions(useActivitySchedulesStore, [
        'fetchSchedules',
    ]),

    initState() {
      this.workingSchedules = this.assignedSchedules.map(s => ({ ...s, pendingRemove: false }));
      this.schedulesToAdd   = [];
      this.selectedToAdd    = null;
    },

    markForRemoval(item) {
      item.pendingRemove = true;
    },

    cancelRemoval(item) {
      item.pendingRemove = false;
    },

    addSchedule() {
      if (!this.selectedToAdd) return;
      this.schedulesToAdd.push({ ...this.selectedToAdd });
      this.selectedToAdd = null;
    },

    cancelAdd(item) {
      this.schedulesToAdd = this.schedulesToAdd.filter(s => s.activityScheduleId !== item.activityScheduleId);
    },

    async handleSubmit() {
      this.saveError = '';
      try {
        await this.onSubmit(
            this.schedulesToAdd.map(s => s.activityScheduleId),
            this.schedulesToRemove.map(s => s.activityScheduleId),
        );
      } catch (err) {
        this.saveError = saveFailureMessage(err);
        return;
      }
      this.show = false;
    },

    // FrDialog closes itself on Cancel
    handleCancel() {
      this.saveError = '';
      this.initState();
    },
  },

  async mounted() {
    await this.fetchSchedules();
  },

  watch: {
    assignedSchedules: {
      immediate: true,
      handler() {
        this.initState();
      },
    },
  },
};
</script>

<style scoped>
.pending-remove {
  text-decoration: line-through;
}
</style>

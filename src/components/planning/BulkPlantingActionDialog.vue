<template>
  <!-- Two steps in one dialog: what to do, then a look at it before it's sent. confirm-loading
       keeps it from being sent twice -->
  <fr-dialog
      v-model="show"
      :title="reviewing ? `${chosen.label} ${countOfPlantings}?` : 'Bulk Action'"
      size="medium"
      persistent
      scrollable
      :confirm-text="reviewing ? 'Confirm' : 'Next'"
      :confirm-disabled="!canContinue"
      :confirm-loading="saving"
      @confirm="handleConfirm"
      @cancel="handleCancel">
    <template #activator>
      <fr-btn color="primary" :disabled="plantings.length === 0" @click="show = true">Bulk action</fr-btn>
    </template>

    <template v-if="reviewing" #actions-start>
      <fr-btn variant="text" color="neutral" :disabled="saving" @click="goBack">Back</fr-btn>
    </template>

    <fr-stack v-if="!reviewing">
      <fr-segmented-control
          v-model="form.action"
          class="action-choice"
          :options="actions"
          option-label="label"
          option-value="type"
          option-disabled="disabled"
          :label="`Action for ${countOfPlantings}`"/>
      <fr-text v-for="reason in reasons" :key="reason" variant="body2" muted class="action-reason">{{ reason }}</fr-text>

      <template v-if="chosen">
        <fr-select
            v-if="isPlant"
            v-model="form.plotId"
            :options="sortedPlots"
            option-label="friendlyName"
            option-value="plotId"
            label="Select Plot"
            clearable/>
        <fr-date-field v-if="dateLabel" v-model="day" id="bulk-action-date" :label="dateLabel"/>

        <template v-if="isReschedule">
          <fr-segmented-control v-model="form.moveBy" :options="movesBy" label="Move"/>
          <!-- the service keeps a planting within its year -->
          <fr-date-field
              v-if="form.moveBy === 'day'"
              v-model="targetDay"
              id="bulk-action-target-date"
              label="New planting day"
              :min="`${year}-01-01`"
              :max="`${year}-12-31`"/>
          <template v-else>
            <fr-inline align="end" wrap>
              <fr-text-field v-model.number="form.weeks" type="number" min="1" max="52" label="Weeks"/>
              <fr-segmented-control v-model="form.direction" :options="directions" label="Direction"/>
            </fr-inline>
            <fr-text variant="body2" muted>
              Each planting moves from its own planting day, or from the year's if it has none.
            </fr-text>
          </template>
        </template>

        <template v-if="asksForNumbers">
          <fr-inline v-if="plantingsToNumber.length > 1" align="center">
            <fr-text-field v-model.number="form.numberForAll" type="number" min="1" label="Set all to"/>
            <fr-btn variant="tonal" :disabled="!isPlantingNumber(form.numberForAll)" @click="setAllNumbers">Set all</fr-btn>
          </fr-inline>
          <fr-text variant="body2" muted>{{ numberHint }}</fr-text>
        </template>
        <fr-table v-if="showsNumbers" class="planting-numbers">
          <thead>
          <tr>
            <th>Planting</th>
            <th>{{ numberTitle }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="planting in acting" :key="planting.plantingId">
            <td>{{ planting.plantingName }}</td>
            <td>
              <fr-text-field
                  v-if="needsNumber(planting)"
                  v-model.number="form.numbers[planting.plantingId]"
                  type="number"
                  min="1"
                  :aria-label="`${numberTitle}: ${planting.plantingName}`"/>
              <template v-else>{{ planting.numberSown }}</template>
            </td>
          </tr>
          </tbody>
        </fr-table>

        <fr-textarea v-model="form.comment" :label="isComment ? 'Comment' : 'Comment (optional)'" rows="4"/>
      </template>
    </fr-stack>

    <fr-stack v-else>
      <fr-alert v-if="saveError" color="danger" :text="saveError"/>
      <dl class="action-data">
        <template v-for="{ name, value } in shared" :key="name">
          <dt><fr-text variant="body2" muted>{{ name }}</fr-text></dt>
          <dd class="multiline">{{ value }}</dd>
        </template>
      </dl>
      <fr-table class="plantings-to-act-on">
        <thead>
        <tr>
          <th>Planting</th>
          <th>Plant</th>
          <th v-if="showsNumbers">{{ numberTitle }}</th>
          <th v-if="isShift">New Planting Day</th>
        </tr>
        </thead>
        <tbody>
        <tr v-for="planting in acting" :key="planting.plantingId">
          <td>{{ planting.plantingName }}</td>
          <td>{{ planting.plantName }}</td>
          <td v-if="showsNumbers">{{ numberOf(planting) }}</td>
          <td v-if="isShift">{{ newDayOf(planting) }}</td>
        </tr>
        </tbody>
      </fr-table>
    </fr-stack>
  </fr-dialog>
</template>

<script>
import dayjs from 'dayjs';
import {
  FrAlert, FrBtn, FrDateField, FrDialog, FrInline, FrSegmentedControl, FrSelect, FrStack, FrTable, FrText, FrTextarea,
  FrTextField,
} from '@feral-auth/vue-components';

import plantingUtils from '@/utils/plantings';
import sorting from '@/utils/sorting';
import {
  bulkActionsFor, isPlantingNumber, isShiftWeeks, mayHaveSaved, needsNumber, takesNumbers,
} from '@/utils/bulk-actions';
import { dayOfYearIn, toLocalDate } from '@/utils/dates';
import { hasText, isChosen } from '@/utils/form-rules';
import { saveFailureMessage } from '@/utils/save-failures';

const { plantingActions } = plantingUtils;

// today: the day it's opened, not the day the page was. `numbers` holds each
// planting's own, by its id
const emptyForm = () => ({
  action: null,
  day: toLocalDate(new Date()),
  plotId: null,
  numbers: {},
  numberForAll: null,
  // for a Reschedule: to one day, or by weeks
  moveBy: 'day',
  targetDay: null,
  weeks: null,
  direction: 'later',
  comment: null,
});

export default {
  name: 'BulkPlantingActionDialog',

  components: {
    FrAlert,
    FrBtn,
    FrDateField,
    FrDialog,
    FrInline,
    FrSegmentedControl,
    FrSelect,
    FrStack,
    FrTable,
    FrText,
    FrTextarea,
    FrTextField,
  },

  props: {
    // the selected plantings, as the plan lists them
    plantings: {
      type: Array,
      required: true,
    },
    plots: {
      type: Array,
      required: true,
    },
    // the plan's
    year: {
      type: Number,
      required: true,
    },
    // when the year is planted out, YYYY-MM-DD
    plantingDay: {
      type: String,
      default: null,
    },
    // given the action, the data they share, and each planting with its number
    onSubmit: {
      type: Function,
      required: true,
    },
  },

  emits: ['cancel'],

  data() {
    return {
      show: false,
      reviewing: false,
      saving: false,
      saveError: '',
      // the plantings as they were when it opened
      acting: [],
      form: emptyForm(),
      movesBy: [{ label: 'To a day', value: 'day' }, { label: 'By weeks', value: 'weeks' }],
      directions: [{ label: 'Later', value: 'later' }, { label: 'Earlier', value: 'earlier' }],
    };
  },

  computed: {
    countOfPlantings() {
      return this.acting.length === 1 ? '1 planting' : `${this.acting.length} plantings`;
    },

    actions() {
      return bulkActionsFor(this.acting);
    },

    reasons() {
      return this.actions.filter(action => action.disabled).map(action => action.reason);
    },

    chosen() {
      return this.actions.find(action => action.type === this.form.action);
    },

    isPlant() {
      return this.form.action === plantingActions.plant;
    },

    isReschedule() {
      return this.form.action === plantingActions.reschedule;
    },

    // by weeks, so each planting has a new day of its own
    isShift() {
      return this.isReschedule && this.form.moveBy === 'weeks';
    },

    shiftWeeks() {
      return this.form.direction === 'later' ? this.form.weeks : -this.form.weeks;
    },

    isComment() {
      return this.form.action === plantingActions.comment;
    },

    dateLabel() {
      return { [plantingActions.start]: 'Date sown', [plantingActions.plant]: 'Date planted' }[this.form.action];
    },

    // the calendar can clear the field, but the action needs a day
    day: {
      get() {
        return this.form.day;
      },
      set(day) {
        if (day) {
          this.form.day = day;
        }
      },
    },

    targetDay: {
      get() {
        return this.form.targetDay;
      },
      set(day) {
        if (day) {
          this.form.targetDay = day;
        }
      },
    },

    movesEnough() {
      return this.form.moveBy === 'day' ? isChosen(this.form.targetDay) : isShiftWeeks(this.form.weeks);
    },

    // the move, as the review shows it
    move() {
      const { moveBy, targetDay, weeks, direction } = this.form;
      return moveBy === 'day'
          ? { name: 'New planting day', value: dayjs(targetDay).format('MMM D, YYYY') }
          : { name: 'Move', value: `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ${direction}` };
    },

    sortedPlots() {
      return [...this.plots].sort(sorting.sortByFriendlyName);
    },

    showsNumbers() {
      return takesNumbers(this.form.action);
    },

    numberTitle() {
      return this.isPlant ? 'Number Planted' : 'Number Sown';
    },

    plantingsToNumber() {
      return this.acting.filter(this.needsNumber);
    },

    asksForNumbers() {
      return this.plantingsToNumber.length > 0;
    },

    numberHint() {
      return this.isPlant
          ? 'All that were sown are planted. Enter a number, at least 1, where none was recorded.'
          : 'Each planting needs a number, at least 1.';
    },

    // what the service requires, so it's asked for before the review
    canContinue() {
      return Boolean(this.chosen) && !this.chosen.disabled
          && this.plantingsToNumber.every(planting => isPlantingNumber(this.form.numbers[planting.plantingId]))
          && (!this.isReschedule || this.movesEnough)
          && (!this.isPlant || isChosen(this.form.plotId))
          && (!this.isComment || hasText(this.form.comment));
    },

    // the data they share, as the review shows it
    shared() {
      return [
        ...(this.isPlant ? [{ name: 'Plot', value: this.plots.find(plot => plot.plotId === this.form.plotId)?.friendlyName }] : []),
        ...(this.dateLabel ? [{ name: this.dateLabel, value: dayjs(this.form.day).format('MMM D, YYYY') }] : []),
        ...(this.isReschedule ? [this.move] : []),
        ...(hasText(this.form.comment) ? [{ name: 'Comment', value: this.form.comment }] : []),
      ];
    },
  },

  methods: {
    isPlantingNumber,

    needsNumber(planting) {
      return needsNumber(this.form.action, planting);
    },

    numberOf(planting) {
      return this.needsNumber(planting) ? this.form.numbers[planting.plantingId] : planting.numberSown;
    },

    // with its year, as a shift can leave the plan's, which the service refuses
    newDayOf(planting) {
      return dayOfYearIn(this.year, planting.plantingDay).add(this.shiftWeeks, 'week').format('MMM D, YYYY');
    },

    setAllNumbers() {
      this.plantingsToNumber.forEach(planting => {
        this.form.numbers[planting.plantingId] = this.form.numberForAll;
      });
    },

    getSharedData() {
      const comment = hasText(this.form.comment) ? this.form.comment : null;
      switch (this.form.action) {
        case plantingActions.start:
          return { sowDate: this.form.day, comment };
        case plantingActions.plant:
          return { transplantDate: this.form.day, plotId: this.form.plotId, comment };
        case plantingActions.reschedule:
          return this.form.moveBy === 'day'
              ? { targetPlantingDate: this.form.targetDay, comment }
              : { shiftWeeks: this.shiftWeeks, comment };
        default:
          return { comment };
      }
    },

    // only a number that was asked for is sent: the service has the others
    getPlantings() {
      const field = this.isPlant ? 'numberTransplanted' : 'numberSown';
      return this.acting.map(planting => ({
        plantingId: planting.plantingId,
        ...(this.needsNumber(planting) ? { [field]: this.numberOf(planting) } : {}),
      }));
    },

    handleConfirm() {
      if (!this.reviewing) {
        this.reviewing = true;
        return;
      }
      return this.submit();
    },

    async submit() {
      if (this.saving) {
        return;
      }
      this.saveError = '';
      this.saving = true;
      try {
        await this.onSubmit(this.form.action, this.getSharedData(), this.getPlantings());
      } catch (err) {
        this.saveError = this.failureMessage(err);
        return;
      } finally {
        this.saving = false;
      }
      this.show = false;
    },

    failureMessage(err) {
      return mayHaveSaved(err)
          ? "No answer, so this may have been saved. Cancel, and check the plan before trying again."
          : `Nothing was saved. ${saveFailureMessage(err, 'Try again.')}`;
    },

    goBack() {
      this.saveError = '';
      this.reviewing = false;
    },

    handleCancel() {
      this.show = false;
      this.$emit('cancel');
    },
  },

  watch: {
    // each open starts afresh, so a cancelled entry is gone
    show(open) {
      if (open) {
        this.acting = [...this.plantings];
        this.form = { ...emptyForm(), targetDay: this.plantingDay };
        this.reviewing = false;
        this.saveError = '';
      }
    },
  },
}
</script>

<style scoped>
.action-data {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 16px;
  margin: 0;
}

.action-data dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.multiline {
  white-space: pre-line;
}

/* on a phone the actions take two rows: in one, the last was cut off */
@media (max-width: 600px) {
  .action-choice :deep(.v-btn-group) {
    flex-wrap: wrap;
    height: auto;
  }

  .action-choice :deep(.v-btn) {
    flex: 1 1 auto;
    min-height: 36px;
  }
}
</style>

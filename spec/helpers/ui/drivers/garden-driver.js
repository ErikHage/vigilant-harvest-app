import { expectThat } from './assertions';
import { asGardener } from '../support/sessions';
import {
    assignPlantSchedules, insertActivitySchedule, insertPlantCategory, insertPlantSubcategory, insertPlanting,
    insertJournalEntry, insertPlantingYear, listActivitySchedules, listHarvestTypes, listPlantCategories, listPlantings,
    insertMap, insertScheduleItem, listPlants, listPlots, performPlantingAction, upsertHarvests, upsertPlant, upsertPlot,
} from '../support/service-client';
import { status } from '../support/status-codes';

const describe = reply => reply.error ?? `${reply.status} ${JSON.stringify(reply.body)}`;
const answered = (reply, code) => reply.error === undefined && reply.status === code;

/** Finds one thing in a list the service sent, or says what was there instead. */
function findIn(reply, matches, what) {
    const found = Array.isArray(reply.body) ? reply.body.find(matches) : undefined;
    expectThat(found !== undefined, `the service to list ${what}`, describe(reply), `looking up ${what}`);
    return found;
}

/** The service's ids for a category, by its name, and for one of its subcategories. */
async function categoryIds(token, { categoryName, subcategoryName }) {
    const category = findIn(await listPlantCategories(token), each => each.categoryName === categoryName,
        `the plant category ${categoryName}`);
    if (subcategoryName === undefined) {
        return { categoryId: category.categoryId };
    }
    const subcategory = findIn({ body: category.subcategories }, each => each.subcategoryName === subcategoryName,
        `the subcategory ${subcategoryName} in ${categoryName}`);
    return { categoryId: category.categoryId, subcategoryId: subcategory.subcategoryId };
}

/** A plant's details as the world keeps them, as the service takes them. */
function plantRequest(plant, subcategoryId, defaultHarvestTypeId) {
    const { defaultHarvestType, ...harvesting } = plant.harvesting;
    return {
        subcategoryId,
        friendlyName: plant.friendlyName,
        lifespanType: plant.lifespanType,
        tags: plant.tags,
        description: plant.description,
        taxonomy: plant.taxonomy,
        sowing: plant.sowing,
        planting: plant.planting,
        growing: plant.growing,
        harvesting: { ...harvesting, defaultHarvestTypeId },
    };
}

/**
 * Arranges, through the service's API, what a test needs but isn't about,
 * as the gardener. Each method asserts its call succeeded, so a test can't
 * go on over a garden that isn't as it says.
 */
export function createGardenDriver() {
    return {
        /**
         * Creates the plot, then, for an inactive one, makes it inactive: the
         * service makes every new plot active, whatever it's sent.
         */
        async createPlot({ friendlyName, lengthInInches, widthInInches, plotType, isActive }) {
            const what = `arranging the plot ${friendlyName}`;

            const replies = await asGardener(async token => {
                const plot = { friendlyName, lengthInInches, widthInInches, plotType, isActive: true };
                const created = await upsertPlot(token, plot);
                if (!answered(created, status.created) || isActive) {
                    return { created };
                }
                return { created, deactivated: await upsertPlot(token, { ...plot, plotId: created.body.plotId, isActive: false }) };
            });
            expectThat(answered(replies.created ?? replies, status.created), 'the service to create it (201)',
                describe(replies.created ?? replies), what);
            if (replies.deactivated) {
                expectThat(answered(replies.deactivated, status.ok), 'the service to make it inactive (200)',
                    describe(replies.deactivated), what);
            }
        },

        /** Creates the map, with its plots placed on it, each found by name. */
        async createMap({ name, description, plantingYear, lengthInInches, widthInInches, placements }) {
            const what = `arranging the map ${name}`;

            const reply = await asGardener(async token => {
                const listed = placements.length > 0 ? await listPlots(token) : { body: [] };
                const plots = placements.map(({ friendlyName, x, y, rotated }) => ({
                    plotId: findIn(listed, each => each.friendlyName === friendlyName, `the plot ${friendlyName}`).plotId,
                    x, y, rotated,
                }));
                return insertMap(token, { name, description, plantingYear, lengthInInches, widthInInches, plots });
            });
            expectThat(answered(reply, status.created), 'the service to create it (201)', describe(reply), what);
        },

        /**
         * Adds `year`. With a `previousPlantingYear`, it carries forward the
         * plantings named in `carrying`, found by name; the service needs the
         * list, even empty, whenever it's sent the previous year. So too the
         * maps to copy, which are none: a test copies maps on the add page.
         */
        async createPlantingYear(year, previousPlantingYear = undefined, carrying = []) {
            const what = `arranging the planting year ${year.plantingYear}`
                + (carrying.length > 0 ? `, carrying forward ${carrying.join(', ')}` : '');

            const reply = await asGardener(async token => {
                if (previousPlantingYear === undefined) {
                    return insertPlantingYear(token, year);
                }
                const listed = await listPlantings(token);
                const carryForwardPlantingIds = carrying.map(name =>
                    findIn(listed, each => each.name === name, `the planting ${name}`).plantingId);
                return insertPlantingYear(token, { ...year, previousPlantingYear, carryForwardPlantingIds, copyMapIds: [] });
            });
            expectThat(answered(reply, status.created), 'the service to create it (201)', describe(reply), what);
        },

        async createCategory({ categoryName }) {
            const what = `arranging the plant category ${categoryName}`;

            const reply = await asGardener(token => insertPlantCategory(token, categoryName));
            expectThat(answered(reply, status.created), 'the service to create it (201)', describe(reply), what);
        },

        async createSubcategory({ categoryName, subcategoryName }) {
            const what = `arranging the subcategory ${subcategoryName} in ${categoryName}`;

            const reply = await asGardener(async token => {
                const { categoryId } = await categoryIds(token, { categoryName });
                return insertPlantSubcategory(token, categoryId, subcategoryName);
            });
            expectThat(answered(reply, status.created), 'the service to create it (201)', describe(reply), what);
        },

        async createSchedule(schedule) {
            const what = `arranging the activity schedule ${schedule.name}`;

            const reply = await asGardener(token => insertActivitySchedule(token, schedule));
            expectThat(answered(reply, status.created), 'the service to create it (201)', describe(reply), what);
        },

        /** Retires the planting, found by its name. */
        async retirePlanting({ name }) {
            const reply = await asGardener(async token => {
                const { plantingId } = findIn(await listPlantings(token), each => each.name === name, `the planting ${name}`);
                return performPlantingAction(token, plantingId, 'RETIRE', { comment: null });
            });
            expectThat(answered(reply, status.ok), 'the service to retire it (200)', describe(reply), `retiring ${name}`);
        },

        /**
         * Creates `planting`; if its status is STARTED or PLANTED, starts it
         * too, sown on its sow date, and if PLANTED plants it out, in no plot.
         * Dates go out as the planting's days, YYYY-MM-DD.
         */
        async createPlanting(planting) {
            const what = `arranging the planting ${planting.name}`;

            const replies = await asGardener(async token => {
                const plant = findIn(await listPlants(token), each => each.friendlyName === planting.plantName,
                    `the plant ${planting.plantName}`);
                const created = await insertPlanting(token, {
                    name: planting.name,
                    plantId: plant.plantId,
                    plantingYear: planting.plantingYear,
                    seedSource: planting.seedSource,
                    lotNumber: planting.lotNumber,
                    leadTimeWeeks: planting.leadTimeWeeks,
                    targetPlantingDate: planting.targetPlantingDate,
                });
                if (!answered(created, status.created) || planting.status === 'CREATED') {
                    return { created };
                }
                const { plantingId } = created.body;
                const started = await performPlantingAction(token, plantingId, 'START', {
                    sowDate: planting.sowDate, numberSown: planting.numberSown, comment: null,
                });
                if (!answered(started, status.ok) || planting.status === 'STARTED') {
                    return { created, started };
                }
                const plotId = planting.plotName === null ? null : findIn(await listPlots(token),
                    each => each.friendlyName === planting.plotName, `the plot ${planting.plotName}`).plotId;
                return {
                    created,
                    started,
                    planted: await performPlantingAction(token, plantingId, 'PLANT', {
                        transplantDate: planting.transplantDate,
                        numberTransplanted: planting.numberTransplanted, plotId, comment: null,
                    }),
                };
            });
            expectThat(answered(replies.created ?? replies, status.created), 'the service to create it (201)',
                describe(replies.created ?? replies), what);
            for (const [step, reply] of [['start', replies.started], ['plant', replies.planted]]) {
                if (reply) {
                    expectThat(answered(reply, status.ok), `the service to ${step} it (200)`, describe(reply), what);
                }
            }
        },

        /** Records a journal entry at noon on its day, a local time with no timezone. */
        async createJournalEntry({ plantingYear, entryDate, entry }) {
            const what = `arranging the journal entry ${entry}`;

            const reply = await asGardener(token => insertJournalEntry(token, {
                plantingYear, entry, entryDate: `${entryDate}T12:00:00`,
            }));
            expectThat(reply.error === undefined && reply.status < 300, 'the service to record it', describe(reply), what);
        },

        /**
         * Files a harvest of `quantity` from `planting` `on` its day, as
         * YYYY-MM-DD, of the harvest type named `type`. With no `type`, the
         * service gives it its plant's default type.
         */
        async createHarvest(planting, quantity, on, type) {
            const what = `arranging a harvest of ${planting.name} on ${on}${type === undefined ? '' : `, of ${type}`}`;

            const reply = await asGardener(async token => {
                const { plantingId } = findIn(await listPlantings(token), each => each.name === planting.name,
                    `the planting ${planting.name}`);
                const harvestTypeId = type === undefined ? undefined : findIn(await listHarvestTypes(token),
                    each => each.harvestTypeName === type, `the harvest type ${type}`).harvestTypeId;
                return upsertHarvests(token, [{
                    plantingId, quantity, harvestDate: on, harvestTypeId,
                }]);
            });
            expectThat(reply.error === undefined && reply.status < 300, 'the service to file it', describe(reply), what);
        },

        /** Adds `item` to its schedule, found by name, as the Add Item dialog would send it. */
        async createScheduleItem(item) {
            const what = `arranging the schedule item ${item.notes}`;

            const reply = await asGardener(async token => {
                const { activityScheduleId } = findIn(await listActivitySchedules(token),
                    each => each.name === item.scheduleName, `the activity schedule ${item.scheduleName}`);
                return insertScheduleItem(token, activityScheduleId, {
                    activityType: item.activityType,
                    subType: item.subType,
                    recurrenceRule: `RRULE:FREQ=${item.frequency.toUpperCase()};INTERVAL=${item.interval}`,
                    startDate: item.startDate,
                    startDateYearOffset: item.startDateYearOffset,
                    endDate: item.endDate,
                    endDateYearOffset: item.endDateYearOffset,
                    notes: item.notes,
                });
            });
            expectThat(reply.error === undefined && reply.status < 300, 'the service to add it', describe(reply), what);
        },

        /** Creates `plant`, then assigns it the schedules named in `scheduleNames`. */
        async createPlant(plant, scheduleNames) {
            const what = `arranging the plant ${plant.friendlyName}`;

            const replies = await asGardener(async token => {
                const { subcategoryId } = await categoryIds(token, plant);
                const harvestType = findIn(await listHarvestTypes(token),
                    each => each.harvestTypeName === plant.harvesting.defaultHarvestType,
                    `the harvest type ${plant.harvesting.defaultHarvestType}`);
                const created = await upsertPlant(token, plantRequest(plant, subcategoryId, harvestType.harvestTypeId));
                if (!answered(created, status.created) || scheduleNames.length === 0) {
                    return { created };
                }
                const schedules = await listActivitySchedules(token);
                const assign = scheduleNames.map(name => findIn(schedules, each => each.name === name,
                    `the activity schedule ${name}`).activityScheduleId);
                return { created, assigned: await assignPlantSchedules(token, created.body.plantId, { assign }) };
            });
            expectThat(answered(replies.created ?? replies, status.created), 'the service to create it (201)',
                describe(replies.created ?? replies), what);
            if (replies.assigned) {
                expectThat(answered(replies.assigned, status.ok), 'the service to assign its schedules (200)',
                    describe(replies.assigned), what);
            }
        },
    };
}

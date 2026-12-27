import { parseDslArgs } from '@feral-auth/ts-simple-dsl';

import {
    active, arrangedStatus, category, count, entry, harvestType, item, layout, leap, map, mapInches, on, optionalPlot, optionalYear, plant, planting, plantings, plot,
    quantity, schedule, schedules, subcategory, tags, year,
} from '../params';

/**
 * The garden as the service holds it, in words: what a test needs but isn't
 * about, arranged through the API rather than the pages. Each step names its
 * thing before creating it, so cleanup deletes it whatever happens next.
 */
export function createGarden(world, driver) {
    return {
        /**
         * There is a plot called `plot`, 8' by 4', a raised bed, with a made-up
         * name, and `active: yes | no` (default yes).
         */
        async hasPlot(...args) {
            const params = parseDslArgs(args, { plot: plot(), active: active() });

            await driver.createPlot(world.newPlot(params.plot, params.active === 'yes'));
        },

        /**
         * There is a map called `map`, in the planting `year` the test named,
         * with a made-up description, `length` inches west to east and
         * `width` inches north to south (12' 6" by 3' if left out), and the
         * plots the test named placed on it, at their size now, as `plot`,
         * `x`, `y` and `rotated` say (none if left out).
         */
        async hasMap(...args) {
            const params = parseDslArgs(args, {
                map: map(), year: year(), length: mapInches(), width: mapInches(), layout: layout(),
            });

            await driver.createMap(world.newMap(params.map, params.year, {
                lengthInInches: params.length,
                widthInInches: params.width,
                layout: params.layout.map(({ plot: alias, x, y, rotated }) => ({ alias, x, y, rotated: rotated === 'yes' })),
            }));
        },

        /**
         * There is a planting called `planting`, of the `plant` the test named,
         * in its planting `year`, with a made-up seed source, lot, lead time and
         * target planting date. With `status: started`, six seeds were sown on
         * April 1 of its year; with `status: planted`, all six were planted out
         * too, on May 1, in the `plot` the test named, or in none if left out;
         * otherwise (`status: created`, the default) nothing has happened to
         * it yet.
         */
        async hasPlanting(...args) {
            const params = parseDslArgs(args, {
                planting: planting(), plant: plant(), year: year(), status: arrangedStatus(), plot: optionalPlot(),
            });
            if (params.plot !== undefined && params.status !== 'planted') {
                throw new Error('hasPlanting: only a planting with `status: planted` is in a plot');
            }

            const { plantingYear } = world.newPlanting(params.planting, params.plant, params.year);
            if (params.status !== 'created') {
                world.updatePlanting(params.planting, {
                    status: 'STARTED', numberSown: 6, sowDate: `${plantingYear}-04-01`,
                });
            }
            if (params.status === 'planted') {
                world.updatePlanting(params.planting, {
                    status: 'PLANTED', numberTransplanted: 6, transplantDate: `${plantingYear}-05-01`,
                    plotName: params.plot === undefined ? null : world.plotNamed(params.plot).friendlyName,
                });
            }
            await driver.createPlanting(world.plantingNamed(params.planting));
        },

        /** The `planting` the test named, which is started, is retired behind the app's back. */
        async retirePlanting(...args) {
            const params = parseDslArgs(args, { planting: planting() });

            await driver.retirePlanting(world.updatePlanting(params.planting, { status: 'RETIRED' }));
        },

        /**
         * There is a journal entry called `entry`, in the `year` the test named,
         * dated `on` a day, `YYYY-MM-DD`, in 2026: the service keeps entries as
         * timestamps, 1971 to 2037, apart from their year.
         */
        async hasJournalEntry(...args) {
            const params = parseDslArgs(args, { entry: entry(), year: year(), on: on() });

            await driver.createJournalEntry(world.newJournalEntry(params.entry, params.year, params.on));
        },

        /**
         * There is a journal entry on each of `days` days in a row, starting
         * `from` a day, `YYYY-MM-DD`, in 2026, in the `year` the test named:
         * a timeline with no gaps, as long as a test needs. Each entry is
         * called by its day.
         */
        async hasJournalEntries(...args) {
            const params = parseDslArgs(args, { year: year(), from: on(), days: count() });

            const start = new Date(`${params.from}T00:00:00Z`);
            for (let i = 0; i < params.days; i++) {
                const day = new Date(start.getTime() + i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
                await driver.createJournalEntry(world.newJournalEntry(day, params.year, day));
            }
        },

        /**
         * There is a harvest of `quantity` from the `planting` the test named,
         * of the harvest `type` named (`pounds`, `fruit`, ...), or of its
         * plant's default type if left out, filed `on` a day, `YYYY-MM-DD`, in
         * 2026: the service keeps harvests as timestamps, 1971 to 2037, apart
         * from their year. One a day of each type for a planting.
         */
        async hasHarvest(...args) {
            const params = parseDslArgs(args, {
                planting: planting(), quantity: quantity(), on: on(), type: harvestType(),
            });

            const { harvests, harvestType: defaultType } = world.plantingNamed(params.planting);
            const type = params.type ?? defaultType;
            if (harvests.some(harvest => harvest.on === params.on && harvest.type === type)) {
                throw new Error(`hasHarvest: the planting "${params.planting}" has a ${type} harvest on ${params.on} already`);
            }
            await driver.createHarvest(world.plantingNamed(params.planting), params.quantity, params.on, params.type);
            world.recordHarvest(params.planting, params.quantity, params.on, type);
        },

        /**
         * There is a planting year called `year`: a year from 8000 to 8999,
         * with its frost and planting dates in it. Steps name it by its alias.
         * `leap: yes` makes it a leap year, and `leap: no` any other.
         *
         * With `after`, it's the year after the one the test named there,
         * `carrying` forward the plantings the test named, each planted in
         * that year: the same plantings, now in both years, with this one
         * their current year, under which their next harvests are filed. The
         * service carries forward only when a year is added, so the two go
         * together.
         */
        async hasPlantingYear(...args) {
            const params = parseDslArgs(args, {
                year: year(), leap: leap(), after: optionalYear(), carrying: plantings(),
            });
            if (params.after === undefined) {
                if (params.carrying.length > 0) {
                    throw new Error('hasPlantingYear: `carrying` needs `after`, the year they are carried from');
                }
                await driver.createPlantingYear(world.newPlantingYear(params.year, params.leap));
                return;
            }
            if (params.leap !== undefined) {
                throw new Error('hasPlantingYear: with `after`, the year is fixed, so `leap` can\'t choose it');
            }

            const previous = world.plantingYearNamed(params.after).plantingYear;
            const carried = params.carrying.map(alias => {
                const planting = world.plantingNamed(alias);
                if (planting.status !== 'PLANTED' || planting.plantingYear !== previous) {
                    throw new Error(`hasPlantingYear: only a planting planted in "${params.after}" is carried forward -- `
                        + `arrange "${alias}" with garden.hasPlanting(..., 'year: ${params.after}', 'status: planted')`);
                }
                return planting;
            });
            const next = world.newNextPlantingYear(params.year, params.after, {
                lastFrostDate: `${previous + 1}-04-15`, targetPlantingDate: `${previous + 1}-05-01`,
            });
            for (const alias of params.carrying) {
                world.carryForward(alias, next.plantingYear);
            }
            await driver.createPlantingYear(next, previous, carried.map(planting => planting.name));
        },

        /** There is a plant category called `category`, with no subcategories yet. */
        async hasCategory(...args) {
            const params = parseDslArgs(args, { category: category() });

            await driver.createCategory(world.newCategory(params.category));
        },

        /** There is a subcategory called `subcategory`, in the `category` the test named. */
        async hasSubcategory(...args) {
            const params = parseDslArgs(args, { subcategory: subcategory(), category: category() });

            await driver.createSubcategory(world.newSubcategory(params.subcategory, params.category));
        },

        /** There is an activity schedule called `schedule`, with a description and no items. */
        async hasSchedule(...args) {
            const params = parseDslArgs(args, { schedule: schedule() });

            await driver.createSchedule(world.newSchedule(params.schedule));
        },

        /**
         * The `schedule` the test named has an item called `item`: bone meal
         * every 2 weeks, May 15 to June 30, with made-up notes.
         */
        async hasScheduleItem(...args) {
            const params = parseDslArgs(args, { item: item(), schedule: schedule() });

            await driver.createScheduleItem(world.newScheduleItem(params.item, params.schedule));
        },

        /**
         * There is a plant called `plant`, in the `subcategory` the test named,
         * with every field made up. `tags` are as given, comma-separated, any
         * text (none if left out), and `schedule` names schedules the test
         * named that it's assigned (none if left out).
         */
        async hasPlant(...args) {
            const params = parseDslArgs(args, {
                plant: plant(), subcategory: subcategory(), tags: tags(), schedule: schedules(),
            });

            const scheduleNames = params.schedule.map(alias => world.scheduleNamed(alias).name);
            await driver.createPlant(world.newPlant(params.plant, params.subcategory, params.tags), scheduleNames);
        },
    };
}

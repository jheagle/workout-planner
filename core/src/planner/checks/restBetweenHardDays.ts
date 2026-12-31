import { dayOfWeekOf } from './dayOfWeekOf.ts'
import { firstWeekday } from './firstWeekday.ts'
import { LIMITS } from './limits.ts'
import { muscleName } from './muscleName.ts'
import type { PlanRule } from './types.ts'
import { weekIndexOf } from './weekIndexOf.ts'
import { weightedSets } from './weightedSets.ts'

/** A muscle worked hard one day isn't worked hard the next, also from the last day of a week into the next week. */
export const restBetweenHardDays: PlanRule = ({ items }, context) => [...weightedSets(items, 'muscleId')].flatMap(([muscleId, byDay]) => {
  const hardDays = [...byDay].filter(([, sets]) => sets >= LIMITS.hardDaySets).map(([day]) => day).sort((first, second) => first - second)
  return hardDays
    .filter((day, index) => day - (hardDays[index - 1] ?? -Infinity) < LIMITS.minDaysBetweenHardDays)
    .map(day => ({
      path: `weeks[${String(weekIndexOf(day))}]`,
      message: `${muscleName(context, muscleId)} is worked hard (${String(LIMITS.hardDaySets)}+ weighted sets) on two days in a row ` +
        `(day ${String(dayOfWeekOf(day, firstWeekday(context)))}); leave a day between`
    }))
})

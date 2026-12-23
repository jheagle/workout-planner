import { addDays } from '../dates/addDays.ts'
import { mondayOf } from '../dates/mondayOf.ts'
import type { DateString } from '../dates/types.ts'
import type { ActiveDays, TrainingWeek } from './types.ts'

/**
 * How many days of each week had training, up to this week. Weeks with none are there too: they are the point.
 * @param days - from activeDays
 * @param today
 * @param count - how many weeks, this one included
 * @returns oldest first. A day with both lifting and something else counts as lifting, so the two never add up to
 *   more than 7.
 */
export const trainingWeeks = (days: ActiveDays, today: DateString, count: number): TrainingWeek[] => {
  const thisWeek = mondayOf(today)
  const lifting = new Set(days.lifting)
  const other = new Set(days.other.filter(date => !lifting.has(date)))
  return Array.from({ length: count }, (_, index) => {
    const week = addDays(thisWeek, (index + 1 - count) * 7)
    const dates = Array.from({ length: 7 }, (_, day) => addDays(week, day))
    return { week, lifting: dates.filter(date => lifting.has(date)).length, otherOnly: dates.filter(date => other.has(date)).length }
  })
}

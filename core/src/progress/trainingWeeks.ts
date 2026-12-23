import type { DateString } from '../dates/types.ts'
import type { ActiveDays, TrainingWeek } from './types.ts'

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

/** A date some days later, or earlier. In UTC, where every day has 24 hours. */
const addDays = (date: DateString, days: number): DateString =>
  new Date(Date.parse(date) + days * MILLISECONDS_PER_DAY).toISOString().slice(0, 10) as DateString

/** The Monday of a date's week. */
const mondayOf = (date: DateString): DateString => addDays(date, -((new Date(date).getUTCDay() + 6) % 7))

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

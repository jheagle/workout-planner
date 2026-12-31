import { addDays } from '#core/dates/addDays.ts'
import { localDate } from '#core/dates/localDate.ts'
import { mondayOf } from '#core/dates/mondayOf.ts'
import { parseDate } from '#core/dates/parseDate.ts'

/**
 * A goal whose plan starts on a Monday. The app's plans can start on any day, but this generator's prompt and its saved
 * evals count weeks from a Monday, and savePlan dates the days from it.
 * @param {Object} goal
 * @param {string} [goal.startDate] - the plan starts on the Monday on or after it. One that isn't a date, or is in the past,
 *   stays as it is: checkGoal says so.
 * @param {Date} today - without a start date, the plan starts on the Monday after it
 * @returns {Object} the goal, with that Monday as its startDate
 */
export const fromMonday = (goal, today) => {
  const date = localDate(today)
  const chosen = goal.startDate
  if (chosen === undefined) return { ...goal, startDate: addDays(mondayOf(date), 7) }
  return parseDate(chosen) && chosen >= date ? { ...goal, startDate: mondayOf(addDays(chosen, 6)) } : goal
}

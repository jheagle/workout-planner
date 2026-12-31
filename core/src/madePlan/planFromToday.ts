import { addDays } from '../dates/addDays.ts'
import type { DateString } from '../dates/types.ts'
import { madePlanDays } from './madePlanDays.ts'
import type { MadePlan } from './types.ts'

/**
 * A made plan that can still start. It may have waited past its first workout: then it moves by whole weeks, so the weekdays
 * and the rest between them stay the same.
 * @param madePlan
 * @param today
 * @returns the same one when its first workout is still to come, today included
 */
export const planFromToday = (madePlan: MadePlan, today: DateString): MadePlan => {
  const first = madePlanDays(madePlan, new Map())[0]?.date
  if (!first || first >= today) return madePlan
  const weeksLate = Math.ceil((Date.parse(today) - Date.parse(first)) / (Date.parse(addDays(first, 7)) - Date.parse(first)))
  return { ...madePlan, schedule: madePlan.schedule.map(week => ({ ...week, startDate: addDays(week.startDate, weeksLate * 7) })) }
}

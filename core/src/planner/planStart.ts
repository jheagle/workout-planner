import { addDays } from '../dates/addDays.ts'
import { localDate } from '../dates/localDate.ts'
import type { DateString } from '../dates/types.ts'
import { weekdayOf } from '../dates/weekdayOf.ts'

/**
 * The first day of a plan: the one they picked, or the first day after today that they train on. Its weeks count from there,
 * so they can run from a Thursday to a Wednesday.
 * @param today
 * @param startDate - the day they picked
 * @param trainingDays - the weekdays they train on, 1 (Monday) to 7 (Sunday). Without any, every day counts.
 */
export const planStart = (today: Date, startDate?: DateString, trainingDays: number[] = []): DateString => {
  if (startDate) return startDate
  const tomorrow = addDays(localDate(today), 1)
  const week = Array.from({ length: 7 }, (_, index) => addDays(tomorrow, index))
  return week.find(date => trainingDays.includes(weekdayOf(date))) ?? tomorrow
}

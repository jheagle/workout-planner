import { parseDate } from '../dates/parseDate.ts'
import type { DateString } from '../dates/types.ts'

/**
 * The first day of a plan, at local midnight. With a start date (after travel), the Monday on or after it. Without one, the
 * next Monday: a plan made on a Monday starts a week later, so there's time to read it.
 * @param today
 * @param startDate
 */
export const planStart = (today: Date, startDate?: DateString): Date => {
  const chosen = startDate ? parseDate(startDate) : null
  const start = chosen ?? new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const toMonday = (8 - start.getDay()) % 7
  start.setDate(start.getDate() + (chosen ? toMonday : toMonday || 7))
  return start
}

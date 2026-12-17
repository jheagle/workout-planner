import type { PlannedDay, weekdayType } from '../types'
import { parseDate } from '../../../../core/src/dates/parseDate'

const WEEKDAYS: weekdayType[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/**
 * A planned day's heading: "Monday 2026-12-14, week 2 (lighter)".
 * @param {{date: string, week: number, kind: string}} day
 * @returns {string}
 */
export const formatPlannedDay = (planned: PlannedDay): string => {
  const parsed = parseDate(planned.date)
  let weekday: weekdayType | '' = ''
  if (parsed) {
    // The parser kept complaining that this MIGHT not be a weekdayType or empty string despite if-conditions to prove it, but likes the nullcoalesce better.
    weekday = WEEKDAYS[parsed.getDay()] ?? ''
  }
  return `${weekday} ${planned.date}, week ${String(planned.week)} (${planned.kind})`
}

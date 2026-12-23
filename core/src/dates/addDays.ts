import type { DateString } from './types.ts'

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * A date some days later, or earlier for a negative number. Counted in UTC, where every day has 24 hours.
 * @param date
 * @param days
 */
export const addDays = (date: DateString, days: number): DateString =>
  new Date(Date.parse(date) + days * MILLISECONDS_PER_DAY).toISOString().slice(0, 10) as DateString

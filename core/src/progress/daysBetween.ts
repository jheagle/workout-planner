import type { DateString } from '../dates/types.ts'

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * The days from one date to another; negative when the second is earlier. Counted in UTC, where every day has 24
 * hours, so a clock change in between doesn't matter.
 * @param from
 * @param to
 */
export const daysBetween = (from: DateString, to: DateString): number => (Date.parse(to) - Date.parse(from)) / MILLISECONDS_PER_DAY

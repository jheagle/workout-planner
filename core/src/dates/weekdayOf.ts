import type { DateString } from './types.ts'

/** A date's weekday: 1 is Monday, 7 is Sunday. */
export const weekdayOf = (date: DateString): number => (new Date(date).getUTCDay() + 6) % 7 + 1

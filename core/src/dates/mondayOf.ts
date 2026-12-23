import { addDays } from './addDays.ts'
import type { DateString } from './types.ts'

/** The Monday of a date's week. */
export const mondayOf = (date: DateString): DateString => addDays(date, -((new Date(date).getUTCDay() + 6) % 7))

import { addDays } from './addDays.ts'
import type { DateString } from './types.ts'
import { weekdayOf } from './weekdayOf.ts'

/** The Monday of a date's week. */
export const mondayOf = (date: DateString): DateString => addDays(date, 1 - weekdayOf(date))

import type { DateString } from '../../../core/src/dates/types'
import { formatMonth } from './formatMonth'

/**
 * A date's month and day, short: 'Dec 21'.
 * @param date
 */
export const formatDay = (date: DateString): string => `${formatMonth(date).slice(0, 3)} ${String(Number(date.slice(8)))}`

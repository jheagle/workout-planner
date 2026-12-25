import { parseDate } from '../../../core/src/dates/parseDate'
import type { DateString } from '../../../core/src/dates/types'
import { LOCALE } from '../text/locale'

const months = new Intl.DateTimeFormat(LOCALE, { month: 'short', year: 'numeric' })

/**
 * A date's month and year for an axis: 'Jul 2025' (not 'Jul 25', which reads as a day).
 * @param date - Any day of the month.
 */
export const formatMonth = (date: DateString): string => {
  const parsed = parseDate(date)
  return parsed ? months.format(parsed) : ''
}

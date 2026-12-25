import { parseDate } from '../../../core/src/dates/parseDate'
import type { DateString } from '../../../core/src/dates/types'
import { LOCALE } from '../text/locale'

const months = new Intl.DateTimeFormat(LOCALE, { month: 'short' })

/**
 * The short name of a date's month: 'Dec'.
 * @param date
 */
export const shortMonth = (date: DateString): string => {
  const parsed = parseDate(date)
  return parsed ? months.format(parsed) : ''
}

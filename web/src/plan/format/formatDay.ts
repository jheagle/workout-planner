import { parseDate } from '../../../../core/src/dates/parseDate'
import type { DateString } from '../../../../core/src/dates/types'
import { LOCALE } from '../../text/locale'
import { t } from '../../text/t'

const weekdays = new Intl.DateTimeFormat(LOCALE, { weekday: 'long' })

/** A day with its weekday: "Monday 2026-12-14". */
export const formatDay = (date: DateString): string => {
  const parsed = parseDate(date)
  return t('past.day', { weekday: parsed ? weekdays.format(parsed) : '', date })
}

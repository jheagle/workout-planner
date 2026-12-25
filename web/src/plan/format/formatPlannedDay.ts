import { parseDate } from '../../../../core/src/dates/parseDate'
import { LOCALE } from '../../text/locale'
import { t } from '../../text/t'
import type { PlannedDay } from '../types'

const weekdays = new Intl.DateTimeFormat(LOCALE, { weekday: 'long' })

/**
 * A planned day's heading: "Monday 2026-12-14, week 2 (lighter)".
 * @param {{date: string, week: number, kind: string}} day
 * @returns {string}
 */
export const formatPlannedDay = (planned: PlannedDay): string => {
  const parsed = parseDate(planned.date)
  return t('plan.day', {
    weekday: parsed ? weekdays.format(parsed) : '',
    date: planned.date,
    week: planned.week,
    kind: t(`plan.kind.${planned.kind}`)
  })
}

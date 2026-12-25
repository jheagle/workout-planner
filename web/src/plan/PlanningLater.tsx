import type { ReactNode } from 'react'
import { LOCALE } from '../text/locale'
import { t } from '../text/t'

const weekdays = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' })
/** A Monday, a Wednesday and a Friday, each with how long the lines on its card are. */
const DAYS = [
  { day: weekdays.format(new Date(2026, 0, 5)), lines: ['w-4/5', 'w-3/5', 'w-2/3'] },
  { day: weekdays.format(new Date(2026, 0, 7)), lines: ['w-3/4', 'w-4/5'] },
  { day: weekdays.format(new Date(2026, 0, 9)), lines: ['w-2/3', 'w-4/5', 'w-1/2'] }
]

/** In place of a plan: a sketch of a planned week, which can't be made in the app yet, and what to do until then. */
export default function PlanningLater(): ReactNode {
  return <div className="card grid gap-4">
    <p>
      <span className="me-2 rounded-full bg-tint px-2 py-0.5 text-sm font-semibold text-accent">{t('planning.badge')}</span>
      {t('planning.text')}
    </p>
    <div aria-hidden="true" className="grid grid-cols-3 gap-2">
      {DAYS.map(({ day, lines }) => <div key={day} className="grid min-w-0 content-start gap-2 rounded-lg border-2 border-dashed border-rule p-2">
        <span className="truncate text-xs font-semibold text-muted">{day}</span>
        {lines.map(width => <span key={width} className={`h-2 rounded-full bg-rule ${width}`} />)}
      </div>)}
    </div>
    <div className="grid gap-2">
      <p className="font-semibold">{t('planning.untilThen')}</p>
      <ol className="grid list-decimal gap-1 ps-5">
        <li>{t('planning.stepLog')}</li>
        <li>{t('planning.stepReady')}</li>
      </ol>
    </div>
  </div>
}

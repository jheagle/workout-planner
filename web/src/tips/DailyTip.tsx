import type { ReactNode } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import { t } from '../text/t'
import { tipFor } from './tipFor'
import type { TipKind } from './tips'

/** The lines of each faint picture, on a grid of 24 by 24. */
const PICTURES: Record<TipKind, string> = {
  app: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM11 19h2M9 11l2 2 4-4',
  training: 'M2 12h20M5 8v8M8 5v14M16 5v14M19 8v8',
  health: 'M12 20S3.5 14.8 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 5.8-8.5 11-8.5 11Z',
  kind: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5'
}

/** Something kind or useful for a day with nothing on it yet, over a faint picture. */
export default function DailyTip({ date }: { date: DateString }): ReactNode {
  const { id, kind } = tipFor(date)
  return <aside aria-label={t('tips.label')} className="relative grid min-h-48 content-center gap-1 overflow-hidden rounded-xl bg-tint p-6 pe-20">
    <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute -bottom-6 -end-6 size-44 text-accent opacity-15" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d={PICTURES[kind]} />
    </svg>
    <h3 className="relative text-lg font-semibold">{t(`tips.${id}.title`)}</h3>
    <p className="relative">{t(`tips.${id}.text`)}</p>
  </aside>
}

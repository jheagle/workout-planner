import type { PointerEvent, ReactNode } from 'react'
import { useId, useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import type { TrainingWeek } from '../../../core/src/progress/types'
import { formatMonth } from './formatMonth'
import './progress.css'
import { useWidth } from './useWidth'

const HEIGHT = 180
const EDGE = { top: 8, right: 12, bottom: 24, left: 40 }
const DAYS = 7
const WIDEST_BAR = 24
const GAP = 2
const PIXELS_PER_MONTH_LABEL = 70

type Props = {
  /** From trainingWeeks: every week, oldest first, the empty ones too. */
  weeks: TrainingWeek[],
  /** The last day with something else than lifting, which comes from exports: after it nothing is known. */
  lastOther: DateString | undefined
}

/** In words: '2 days lifting, 1 day other activity'. */
const inWords = ({ lifting, otherOnly }: TrainingWeek): string =>
  `${String(lifting)} ${lifting === 1 ? 'day' : 'days'} lifting, ${String(otherOnly)} ${otherOnly === 1 ? 'day' : 'days'} other activity`

/** The days trained in each week, as bars: lifting below, days with only something else on top. */
export default function TrainingDaysChart({ weeks, lastOther }: Props): ReactNode {
  const [ref, width] = useWidth<HTMLDivElement>(360)
  const [picked, setPicked] = useState<number | null>(null)
  const titleId = useId()
  const index = Math.min(picked ?? weeks.length - 1, weeks.length - 1)
  const shown = weeks[index]
  if (!shown) return null

  const right = Math.max(width - EDGE.right, EDGE.left + weeks.length)
  const bottom = HEIGHT - EDGE.bottom
  const band = (right - EDGE.left) / weeks.length
  const bar = Math.min(WIDEST_BAR, Math.max(1, band - GAP))
  const day = (bottom - EDGE.top) / DAYS
  const left = (at: number): number => EDGE.left + at * band + (band - bar) / 2
  // The weeks that start a month, as many as there is room to name
  const starts = weeks.map(({ week }, at) => ({ week, at })).filter(({ week, at }) => at > 0 && week.slice(0, 7) !== weeks[at - 1]?.week.slice(0, 7))
  const every = Math.ceil(starts.length / Math.max(1, Math.floor((right - EDGE.left) / PIXELS_PER_MONTH_LABEL)))

  const pick = (event: PointerEvent<SVGSVGElement>): void => {
    const pointer = event.clientX - event.currentTarget.getBoundingClientRect().left
    setPicked(Math.max(0, Math.min(weeks.length - 1, Math.floor((pointer - EDGE.left) / band))))
  }

  return <figure className="progress-chart my-4 text-(--chart-ink)" aria-labelledby={titleId}>
    <figcaption id={titleId} className="font-semibold">Training days a week</figcaption>
    <p className="text-sm text-(--chart-ink-quiet)">
      <strong className="text-base text-(--chart-ink)">{shown.lifting + shown.otherOnly} of 7</strong> in the week of {shown.week}: {inWords(shown)}
    </p>
    <div ref={ref} className="relative focus-within:outline-2 focus-within:outline-(--chart-series)">
      {/* The numbers are in the slider's text and in the table, so the drawing itself is skipped by screen readers */}
      <svg
        width="100%"
        height={HEIGHT}
        aria-hidden="true"
        className="block touch-pan-y bg-(--chart-surface)"
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={() => { setPicked(null) }}
      >
        {[0, 2, 4, 6].map(tick => <g key={tick}>
          <line x1={EDGE.left} x2={right} y1={bottom - tick * day} y2={bottom - tick * day} stroke={tick ? 'var(--chart-grid)' : 'var(--chart-axis)'} />
          <text x={EDGE.left - 6} y={bottom - tick * day + 4} textAnchor="end" fontSize={12} className="tabular-nums" fill="var(--chart-ink-quiet)">{tick}</text>
        </g>)}
        {starts.filter((_, at) => at % every === 0).filter(({ at }) => left(at) <= right - 20)
          .map(({ week, at }) => <text key={week} x={left(at) + bar / 2} y={HEIGHT - 6} textAnchor="middle" fontSize={12} fill="var(--chart-ink-quiet)">{formatMonth(week)}</text>)}
        {weeks.map(({ week, lifting, otherOnly }, at) => <g key={week} opacity={picked === null || picked === at ? 1 : 0.5}>
          {lifting > 0 && <rect x={left(at)} y={bottom - lifting * day} width={bar} height={lifting * day} fill="var(--chart-series)" />}
          {otherOnly > 0 && <rect x={left(at)} y={bottom - (lifting + otherOnly) * day} width={bar} height={otherOnly * day - (lifting ? GAP : 0)} fill="var(--chart-other)" />}
        </g>)}
      </svg>
      <input
        type="range"
        className="sr-only"
        aria-label="Week in Training days a week"
        aria-valuetext={`Week of ${shown.week}: ${inWords(shown)}`}
        min={0}
        max={weeks.length - 1}
        value={index}
        onChange={event => { setPicked(Number(event.target.value)) }}
      />
    </div>
    <ul className="flex flex-wrap gap-x-4 text-sm text-(--chart-ink-quiet)">
      <li><span aria-hidden="true" className="mr-1 inline-block size-3 bg-(--chart-series) align-middle" />Lifting</li>
      <li><span aria-hidden="true" className="mr-1 inline-block size-3 bg-(--chart-other) align-middle" />Only other activity</li>
    </ul>
    {lastOther && <p className="text-sm text-(--chart-ink-quiet)">Other activity is known up to {lastOther}.</p>}
    <details className="text-sm">
      <summary>Show as a table</summary>
      <table className="tabular-nums">
        <thead><tr><th scope="col">Week of</th><th scope="col">Lifting</th><th scope="col">Only other</th></tr></thead>
        <tbody>
          {weeks.map(({ week, lifting, otherOnly }) => <tr key={week}>
            <th scope="row" className="pr-4 font-normal">{week}</th>
            <td className="pr-4">{lifting}</td>
            <td>{otherOnly}</td>
          </tr>).toReversed()}
        </tbody>
      </table>
    </details>
  </figure>
}

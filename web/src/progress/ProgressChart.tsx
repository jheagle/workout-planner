import type { PointerEvent, ReactNode } from 'react'
import { useId, useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import { daysBetween } from '../../../core/src/progress/daysBetween'
import { splitPoints } from '../../../core/src/progress/splitPoints'
import type { ProgressPoint, WeightPhase } from '../../../core/src/progress/types'
import { formatAmount } from '../../../core/src/units/formatAmount'
import type { WeightUnit } from '../../../core/src/units/types'
import { formatMonth } from './formatMonth'
import './progress.css'
import { amountTicks } from './scale/amountTicks'
import { monthTicks } from './scale/monthTicks'
import { useWidth } from './useWidth'
import { t } from '../text/t'
import { tNodes } from '../text/tNodes'

const HEIGHT = 240
const EDGE = { top: 24, right: 12, bottom: 24, left: 40 }
/** Above this many points, big dots would cover each other and the trend. */
const MANY_POINTS = 100
const PIXELS_PER_MONTH_LABEL = 70
const PIXELS_FOR_PHASE_NAME = 36

type Props = {
  title: string,
  /** What was measured, in date order. */
  points: ProgressPoint[],
  /** The same days, smoothed. */
  trend: ProgressPoint[],
  phases: WeightPhase[],
  /** The first day of each change to another machine: the trend starts again there. */
  newMachine?: DateString[] | undefined,
  unit: WeightUnit
}

/**
 * One series over time: a dot for each day, a line for the trend, and the cuts and bulks shaded behind. Pointing at a
 * day, or moving to it with the arrow keys, shows its numbers above the chart; the table has them all. A dashed line
 * marks a new machine.
 */
export default function ProgressChart({ title, points, trend, phases, newMachine = [], unit }: Props): ReactNode {
  const [ref, width] = useWidth<HTMLDivElement>(360)
  const [picked, setPicked] = useState<number | null>(null)
  const titleId = useId()
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last) return null

  const index = Math.min(picked ?? points.length - 1, points.length - 1)
  const shown = points[index] ?? last
  const amounts = points.map(point => point.amount)
  const ticks = amountTicks(Math.min(...amounts), Math.max(...amounts))
  const least = ticks[0] ?? 0
  const most = ticks.at(-1) ?? 1
  const right = Math.max(width - EDGE.right, EDGE.left + 1)
  const bottom = HEIGHT - EDGE.bottom
  const totalDays = daysBetween(first.date, last.date) || 1
  const x = (date: ProgressPoint['date']): number => EDGE.left + daysBetween(first.date, date) / totalDays * (right - EDGE.left)
  const y = (amount: number): number => bottom - (amount - least) / (most - least) * (bottom - EDGE.top)
  const bands = phases
    .map(phase => ({ ...phase, start: Math.max(x(phase.from), EDGE.left), end: Math.min(x(phase.to), right) }))
    .filter(({ start, end }) => end > start)
  const phaseOn = (date: ProgressPoint['date']): WeightPhase['kind'] | undefined =>
    phases.findLast(({ from, to }) => from <= date && date <= to)?.kind
  const phaseName = (date: ProgressPoint['date']): string => {
    const kind = phaseOn(date)
    return kind ? t(`chart.phase.${kind}`) : ''
  }
  const withUnit = (amount: number | undefined): string => amount === undefined ? '' : `${formatAmount(amount)} ${unit}`
  const trendOn = withUnit(trend[index]?.amount)
  const phase = phaseOn(shown.date)
  // A change before the first point has nothing on its other side
  const machineDays = newMachine.filter(date => first.date < date && date <= last.date)
  const notes = [phase && t(`chart.note.${phase}`), machineDays.includes(shown.date) && t('chart.note.newMachine')].map(note => note ? t('chart.note', { note }) : '').join('')

  const pickNearest = (event: PointerEvent<SVGSVGElement>): void => {
    const pointer = event.clientX - event.currentTarget.getBoundingClientRect().left
    let nearest = 0
    points.forEach((point, at) => {
      if (Math.abs(x(point.date) - pointer) < Math.abs(x(points[nearest]?.date ?? first.date) - pointer)) nearest = at
    })
    setPicked(nearest)
  }

  return <figure className="progress-chart card text-(--chart-ink)" aria-labelledby={titleId}>
    <figcaption id={titleId} className="font-heading font-semibold">{title}</figcaption>
    <p className="text-sm text-(--chart-ink-quiet)">
      {tNodes('chart.reading', {
        amount: <strong className="text-base text-(--chart-ink)">{withUnit(shown.amount)}</strong>
      }, { date: shown.date, trend: trendOn, notes })}
    </p>
    <div ref={ref} className="relative focus-within:outline-2 focus-within:outline-(--chart-series)">
      {/* The numbers are in the slider's text and in the table, so the drawing itself is skipped by screen readers */}
      <svg
        width="100%"
        height={HEIGHT}
        aria-hidden="true"
        className="block touch-pan-y bg-(--chart-surface)"
        onPointerDown={pickNearest}
        onPointerMove={pickNearest}
        onPointerLeave={() => { setPicked(null) }}
      >
        {bands.map(({ kind, from, start, end }) => <g key={from}>
          <rect x={start} y={EDGE.top} width={end - start} height={bottom - EDGE.top} fill={`var(--chart-${kind})`} fillOpacity={0.14} />
          {end - start >= PIXELS_FOR_PHASE_NAME && <text x={(start + end) / 2} y={EDGE.top - 8} textAnchor="middle" fontSize={12} fill="var(--chart-ink-quiet)">{t(`chart.phase.${kind}`)}</text>}
        </g>)}
        {ticks.map(tick => <g key={tick}>
          <line x1={EDGE.left} x2={right} y1={y(tick)} y2={y(tick)} stroke={tick === least ? 'var(--chart-axis)' : 'var(--chart-grid)'} />
          <text x={EDGE.left - 6} y={y(tick) + 4} textAnchor="end" fontSize={12} className="tabular-nums" fill="var(--chart-ink-quiet)">{tick}</text>
        </g>)}
        {monthTicks(first.date, last.date, Math.max(1, Math.floor((right - EDGE.left) / PIXELS_PER_MONTH_LABEL)))
          .filter(date => x(date) <= right - 20)
          .map(date => <text key={date} x={x(date)} y={HEIGHT - 6} textAnchor="middle" fontSize={12} fill="var(--chart-ink-quiet)">{formatMonth(date)}</text>)}
        {machineDays.map(date => <line key={date} data-testid="new-machine" x1={x(date)} x2={x(date)} y1={EDGE.top} y2={bottom} stroke="var(--chart-ink-quiet)" strokeDasharray="4 4" />)}
        {points.map(({ date, amount }) => points.length > MANY_POINTS
          ? <circle key={date} cx={x(date)} cy={y(amount)} r={2} fill="var(--chart-series)" fillOpacity={0.35} />
          : <circle key={date} cx={x(date)} cy={y(amount)} r={4} fill="var(--chart-series)" fillOpacity={0.45} stroke="var(--chart-surface)" />)}
        {splitPoints(trend, machineDays)
          .map(piece => piece.map(({ date, amount }) => `${x(date).toFixed(1)},${y(amount).toFixed(1)}`).join(' '))
          .map(line => <polyline key={line} points={line} fill="none" stroke="var(--chart-series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
        {picked !== null && <line x1={x(shown.date)} x2={x(shown.date)} y1={EDGE.top} y2={bottom} stroke="var(--chart-ink-quiet)" />}
        <circle cx={x(shown.date)} cy={y(shown.amount)} r={5} fill="var(--chart-series)" stroke="var(--chart-surface)" strokeWidth={2} />
      </svg>
      <input
        type="range"
        className="sr-only"
        aria-label={t('chart.dayIn', { title })}
        aria-valuetext={t('chart.dayReading', { date: shown.date, amount: withUnit(shown.amount), trend: trendOn, notes })}
        min={0}
        max={points.length - 1}
        value={index}
        onChange={event => { setPicked(Number(event.target.value)) }}
      />
    </div>
    <ul className="flex flex-wrap gap-x-4 text-sm text-(--chart-ink-quiet)">
      <li><span aria-hidden="true" className="mr-1 inline-block size-2 rounded-full bg-(--chart-series)/50" />{t('chart.eachDay')}</li>
      <li><span aria-hidden="true" className="mr-1 inline-block h-0.5 w-4 bg-(--chart-series) align-middle" />{t('chart.trend')}</li>
      {(['bulk', 'cut'] as const).filter(kind => bands.some(band => band.kind === kind)).map(kind => <li key={kind}>
        <span aria-hidden="true" className={`mr-1 inline-block size-3 align-middle ${kind === 'bulk' ? 'bg-(--chart-bulk)/25' : 'bg-(--chart-cut)/25'}`} />{t(`chart.phase.${kind}`)}
      </li>)}
      {machineDays.length > 0 && <li><span aria-hidden="true" className="mr-1 inline-block h-4 border-l border-dashed border-(--chart-ink-quiet) align-middle" />{t('chart.newMachine')}</li>}
    </ul>
    <details className="text-sm">
      <summary className="cursor-pointer py-3 font-medium text-accent">{t('chart.table')}</summary>
      <table className="tabular-nums">
        <thead><tr><th scope="col">{t('chart.date')}</th><th scope="col">{t(`units.${unit}`)}</th><th scope="col">{t('chart.trend')}</th><th scope="col">{t('chart.phase')}</th></tr></thead>
        <tbody>
          {points.map(({ date, amount }, at) => <tr key={date}>
            <th scope="row" className="pr-4 font-normal">{machineDays.includes(date) ? t('chart.dateNewMachine', { date }) : date}</th>
            <td className="pr-4">{formatAmount(amount)}</td>
            <td className="pr-4">{formatAmount(trend[at]?.amount ?? amount)}</td>
            <td>{phaseName(date)}</td>
          </tr>).toReversed()}
        </tbody>
      </table>
    </details>
  </figure>
}

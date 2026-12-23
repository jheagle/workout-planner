import type { ReactNode } from 'react'
import { useId } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import type { MuscleWeeks } from '../../../core/src/progress/types'
import { WEEKLY_SET_TARGET } from '../../../core/src/rules/musclePriority'
import { formatDay } from './formatDay'
import './progress.css'

type Props = {
  muscles: MuscleWeeks[],
  /** The Mondays to show, oldest first. */
  weeks: DateString[]
}

/** How near the target a week's sets are, as the class that colours the cell. */
const level = (sets: number): string => {
  if (sets >= WEEKLY_SET_TARGET) return 'sets-target'
  if (sets >= WEEKLY_SET_TARGET / 2) return 'sets-half'
  return sets > 0 ? 'sets-some' : ''
}

/** A week's sets as a whole number, so it fits a phone; a small share of a set isn't rounded up to a whole one. */
const label = (sets: number): string => sets < 0.5 ? '<1' : String(Math.round(sets))

/**
 * The weighted sets of each muscle in each week, darker nearer the target. The muscles with the most sets come first,
 * so the ones left behind are at the bottom.
 */
export default function MuscleSetsTable({ muscles, weeks }: Props): ReactNode {
  const titleId = useId()
  const rows = muscles
    .map(({ name, weeks: worked }) => {
      const cells = weeks.map(week => ({ week, sets: worked.find(each => each.week === week)?.sets ?? 0 }))
      return { name, cells, total: cells.reduce((sum, { sets }) => sum + sets, 0) }
    })
    .toSorted((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'en'))

  return <figure className="progress-chart my-4 text-(--chart-ink)" aria-labelledby={titleId}>
    <figcaption id={titleId} className="font-semibold">Sets a week for each muscle</figcaption>
    <p className="text-sm text-(--chart-ink-quiet)">
      The target is {WEEKLY_SET_TARGET}. A set counts for less on a muscle that only helps. Weeks start on Monday.
    </p>
    <ul className="flex flex-wrap gap-x-4 text-sm text-(--chart-ink-quiet)">
      <li><span aria-hidden="true" className="sets-some mr-1 inline-block size-3 align-middle" />Under {WEEKLY_SET_TARGET / 2}</li>
      <li><span aria-hidden="true" className="sets-half mr-1 inline-block size-3 align-middle" />{WEEKLY_SET_TARGET / 2} or more</li>
      <li><span aria-hidden="true" className="sets-target mr-1 inline-block size-3 align-middle" />Target reached</li>
    </ul>
    <table className="w-full max-w-3xl table-fixed border-separate border-spacing-px text-xs">
      <thead>
        <tr>
          <th scope="col" className="w-28 text-left align-bottom font-normal sm:w-56">Muscle</th>
          {weeks.map((week, index) => {
            const [month, day] = formatDay(week).split(' ')
            // A phone has no room for the month in every column, so it's seen only where it changes
            const isNewMonth = week.slice(0, 7) !== weeks[index - 1]?.slice(0, 7)
            return <th key={week} scope="col" className="relative align-bottom font-normal text-(--chart-ink-quiet)">
              <span className={isNewMonth ? 'block' : 'sr-only'}>{month} </span>{day}
            </th>
          })}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, cells }) => <tr key={name}>
          <th scope="row" className="pr-1 text-left font-normal">{name}</th>
          {cells.map(({ week, sets }) => <td key={week} className={`h-6 text-center tabular-nums ${level(sets)}`}>{sets > 0 ? label(sets) : <span className="sr-only">0</span>}</td>)}
        </tr>)}
      </tbody>
    </table>
  </figure>
}

import type { ReactNode } from 'react'
import { countSets } from '../../../core/src/logging/countSets'
import type { LoggedLine } from '../../../core/src/logging/types'
import { nextSet } from '../../../core/src/plan/nextSet'
import type { WeightUnit } from '../../../core/src/units/types'
import { formatSet } from '../logging/format/formatLine'
import type { PlannedExercise } from './types'
import { t } from '../text/t'

/** Each set of a planned exercise on a line of its own: the ones done as they were done, and what the others will be. */
export default function SetList({ exercise, lines, unit }: { exercise: PlannedExercise, lines: readonly LoggedLine[], unit: WeightUnit }): ReactNode {
  const done = lines.flatMap(line => Array.from({ length: line.sets ?? 1 }, () => line))
  const left = Array.from({ length: Math.max(0, exercise.sets - countSets(lines)) }, () => nextSet(exercise, lines))
  return <ol className="grid gap-1 text-sm tabular-nums">
    {[...done, ...left].map((line, index) => {
      const isDone = index < done.length
      const label = t('plan.setNumber', { number: index + 1 })
      // Two sets can be the same, and they never move
      return <li key={label} className={`flex gap-3 ${isDone ? '' : 'text-muted'}`}>
        <span aria-hidden className="w-4 font-semibold text-accent">{isDone && '✓'}</span>
        <span className="min-w-12">{label}</span>
        <span>{formatSet(line, unit)}</span>
        {isDone && <span className="sr-only">{t('plan.setIsDone')}</span>}
      </li>
    })}
  </ol>
}

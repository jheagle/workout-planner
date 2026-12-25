import type { ReactNode } from 'react'
import type { WeightUnit } from '../../../core/src/units/types'
import { formatPlannedAmount } from './format/formatPlannedAmount'
import type { PlannedExercise } from './types'

/** One planned exercise: its name, and what to do of it at the other end. */
export default function PlannedExerciseLine({ exercise, unit }: { exercise: PlannedExercise, unit: WeightUnit }): ReactNode {
  return <span className="flex items-baseline justify-between gap-4">
    <span className="font-medium">{exercise.name}</span>{' '}
    <span className="max-w-1/2 shrink-0 text-end text-sm text-balance text-muted tabular-nums">{formatPlannedAmount(exercise, unit)}</span>
  </span>
}

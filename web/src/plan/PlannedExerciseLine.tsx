import type { ReactNode } from 'react'

type PlannedExerciseLineProps = {
  name: string,
  /** What it's done with, when the name doesn't say so. */
  equipment?: string | undefined,
  amount: string
}

/** One exercise to do: its name, and how much of it at the other end. */
export default function PlannedExerciseLine({ name, equipment, amount }: PlannedExerciseLineProps): ReactNode {
  return <span className="flex items-baseline justify-between gap-4">
    <span>
      <span className="font-medium">{name}</span>
      {equipment && <>{' '}<span className="block text-sm text-muted">{equipment}</span></>}
    </span>{' '}
    <span className="max-w-1/2 shrink-0 text-end text-sm text-balance text-muted tabular-nums">{amount}</span>
  </span>
}

import type { ReactNode } from 'react'

/** One exercise to do: its name, and how much of it at the other end. */
export default function PlannedExerciseLine({ name, amount }: { name: string, amount: string }): ReactNode {
  return <span className="flex items-baseline justify-between gap-4">
    <span className="font-medium">{name}</span>{' '}
    <span className="max-w-1/2 shrink-0 text-end text-sm text-balance text-muted tabular-nums">{amount}</span>
  </span>
}

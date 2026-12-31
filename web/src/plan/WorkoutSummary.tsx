import type { ReactNode } from 'react'
import { t } from '../text/t'
import ExampleTag from './ExampleTag'
import { formatFocus } from './format/formatFocus'
import type { PlannedDay } from './types'

/** The main lifts come first in a plan. */
const TOP = 3

type WorkoutSummaryProps = {
  day: PlannedDay,
  /** Name the first exercises too. Leave out where they're listed anyway. */
  withTop?: boolean
}

/** A planned workout in a line or two: what it's for, how much it is, and the first exercises. */
export default function WorkoutSummary({ day: { focus, exercises = [], isExample }, withTop = false }: WorkoutSummaryProps): ReactNode {
  const size = t('plan.size', {
    exercises: t('plan.exerciseCount', { count: exercises.length }),
    sets: t('plan.setCount', { count: exercises.reduce((sum, { sets }) => sum + sets, 0) })
  })
  return <>
    {isExample && <ExampleTag />}
    <p>{focus ? <><strong>{formatFocus(focus)}</strong>, {size}</> : size}</p>
    {withTop && <p className="text-sm text-muted">{exercises.slice(0, TOP).map(({ name }) => name).join(', ')}</p>}
  </>
}

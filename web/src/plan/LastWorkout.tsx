import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { countSets } from '../../../core/src/logging/countSets'
import { localDate } from '../../../core/src/dates/localDate'
import type { DateString } from '../../../core/src/dates/types'
import { readPastWorkouts } from '../data/progress/readPastWorkouts'
import type { WorkoutToDo } from '../data/plan/readWorkoutToDo'
import { readWorkoutToDo } from '../data/plan/readWorkoutToDo'
import { formatDay } from './format/formatDay'
import { t } from '../text/t'

/** The exercises named before "and more". */
const TOP = 3

/** The last workout, to do the same again, for a day without a plan. Not there until there is one. */
export default function LastWorkout({ onStart }: { onStart: (date: DateString) => void }): ReactNode {
  const [last, setLast] = useState<WorkoutToDo>()
  useEffect(() => {
    let isMounted = true
    readPastWorkouts(localDate())
      .then(({ workouts: [newest] }) => newest && readWorkoutToDo({ from: 'past', date: newest.date }))
      // It's an offer: logging works without it
      .then(read => { if (isMounted) setLast(read) }, () => { if (isMounted) setLast(undefined) })
    return () => { isMounted = false }
  }, [])

  if (!last || last.exercises.length === 0) return null
  const { date, exercises } = last
  return <div className="card grid gap-3">
    <div className="grid gap-1">
      <h3 className="text-sm text-muted">{t('again.last')}</h3>
      <p><strong>{formatDay(date)}</strong>, {t('plan.size', {
        exercises: t('plan.exerciseCount', { count: exercises.length }),
        sets: t('plan.setCount', { count: countSets(exercises.flatMap(({ lines }) => lines)) })
      })}</p>
      <p className="text-sm text-muted">{exercises.slice(0, TOP).map(({ name }) => name).join(', ')}</p>
    </div>
    <button type="button" className="button-tint" onClick={() => { onStart(date) }}>{t('again.do')}</button>
    <a href="#progress" className="link text-sm">{t('again.others')}</a>
  </div>
}

import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { DateString } from '../../../core/src/dates/types'
import type { ExerciseId } from '../../../core/src/records/types'
import { readPlannedDays } from '../data/plan/readPlannedDays'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { formatPlannedDay } from './format/formatPlannedDay'
import { formatPlannedExercise } from './format/formatPlannedExercise'
import type { PlannedDay, PlannedExercise } from './types'

type PlannedWorkoutProps = {
  /** The planned day being done; without one, it only offers today's. */
  startedDay: DateString | undefined,
  /** The exercises logged today. */
  logged: ReadonlySet<ExerciseId>,
  onStart: (day: DateString) => void,
  onStop: () => void,
  /** Log it as planned. */
  onDone: (exercise: PlannedExercise) => Promise<void>,
  /** Put it in the form, to change it first. */
  onChange: (exercise: PlannedExercise) => void
}

/** A planned day as a list to tick off while training. Nothing is logged until it's ticked, or saved from the form. */
export default function PlannedWorkout({ startedDay, logged, onStart, onStop, onDone, onChange }: PlannedWorkoutProps): ReactNode {
  const [day, setDay] = useState<PlannedDay>()
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const date = startedDay ?? localDate()

  useEffect(() => {
    let isMounted = true
    readPlannedDays(date).then(
      days => { if (isMounted) setDay(days.find(each => each.date === date)) },
      // The Plan screen says so when the plan can't be read. Logging works without it
      () => { if (isMounted) setDay(undefined) }
    )
    return () => { isMounted = false }
  }, [date])

  const exercises = day?.exercises ?? []
  if (!day || day.date !== date || exercises.length === 0) return null
  if (!startedDay) {
    return <div className="flex items-center justify-between gap-4">
      <p>Planned for today: {exercises.length} exercises.</p>
      <button type="button" onClick={() => { onStart(day.date) }}>Do this workout</button>
    </div>
  }

  const done = async (exercise: PlannedExercise): Promise<void> => {
    if (saving) return
    setSaving(true)
    setProblem('')
    try {
      await onDone(exercise)
    } catch {
      setProblem("Couldn't save on this phone. Try again.")
    } finally {
      setSaving(false)
    }
  }
  const unit = readPreferredUnit()
  const left = exercises.filter(({ exercise_id }) => !logged.has(exercise_id)).length

  return <section aria-label="Planned workout" className="grid gap-2 rounded-lg border border-neutral-300 p-3">
    <h3 className="font-semibold">{formatPlannedDay(day)}</h3>
    <ol className="grid gap-3">
      {exercises.map(exercise => <li key={exercise.exercise_id} className="grid gap-1">
        <span>{formatPlannedExercise(exercise, unit)}</span>
        {logged.has(exercise.exercise_id)
          ? <span className="font-semibold">✓ Logged</span>
          : <span className="flex gap-2">
            <button type="button" aria-label={`Done as planned: ${exercise.name}`} aria-disabled={saving} onClick={() => { void done(exercise) }}>Done as planned</button>
            <button type="button" aria-label={`Change: ${exercise.name}`} onClick={() => { onChange(exercise) }}>Change</button>
          </span>}
      </li>)}
    </ol>
    <p role="status">{left === 0 ? 'All done!' : `${String(left)} to go.`}</p>
    <p role="alert" className="font-semibold">{problem}</p>
    <button type="button" className="justify-self-start" onClick={onStop}>{left === 0 ? 'Close the plan' : 'Stop following the plan'}</button>
  </section>
}

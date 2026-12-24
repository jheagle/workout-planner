import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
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
  /** The exercises done today, each with the name of what was done: its own, or another's done in its place. */
  logged: ReadonlyMap<ExerciseId, string>,
  onStart: (day: DateString) => void,
  onStop: () => void,
  /** Log it as planned. */
  onDone: (exercise: PlannedExercise) => Promise<void>,
  /** The form to log one exercise another way, or another one in its place. It calls close once that's saved. */
  form: (exercise: PlannedExercise, close: () => void) => ReactNode
}

/** A planned day as a list to tick off while training. Nothing is logged until it's ticked, or saved from the form. */
export default function PlannedWorkout({ startedDay, logged, onStart, onStop, onDone, form }: PlannedWorkoutProps): ReactNode {
  const [day, setDay] = useState<PlannedDay>()
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const id = useId()
  const [openId, setOpenId] = useState<ExerciseId>()
  const [closedId, setClosedId] = useState<ExerciseId>()
  // The form under it is gone: go back to its exercise, or the list would have moved under the user
  useEffect(() => { if (closedId) document.getElementById(`${id}-${closedId}`)?.focus() }, [id, closedId])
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
      {exercises.map(exercise => {
        const { exercise_id: exerciseId, name } = exercise
        const isLogged = logged.has(exerciseId)
        const isOpen = openId === exerciseId
        const open = isLogged ? 'Add a line' : 'Change'
        return <li key={exerciseId} className="grid gap-1">
          <span>{formatPlannedExercise(exercise, unit)}</span>
          <span className="flex flex-wrap items-center gap-2">
            {isLogged && <span className="me-2 font-semibold">✓ Logged{logged.get(exerciseId) === name ? '' : `: ${logged.get(exerciseId) ?? ''}`}</span>}
            {!isLogged && !isOpen && <button type="button" aria-label={`Done as planned: ${name}`} aria-disabled={saving} onClick={() => { void done(exercise) }}>Done as planned</button>}
            <button
              id={`${id}-${exerciseId}`}
              type="button"
              aria-label={`${isOpen ? 'Cancel' : open}: ${name}`}
              aria-expanded={isOpen}
              onClick={() => {
                setOpenId(isOpen ? undefined : exerciseId)
                setClosedId(undefined)
              }}
            >{isOpen ? 'Cancel' : open}</button>
          </span>
          {isOpen && <div className="my-2 border-s-4 border-neutral-300 ps-3">{form(exercise, () => {
            setOpenId(undefined)
            setClosedId(exerciseId)
          })}</div>}
        </li>
      })}
    </ol>
    <p role="status">{left === 0 ? 'All done!' : `${String(left)} to go.`}</p>
    <p role="alert" className="font-semibold">{problem}</p>
    <button type="button" className="justify-self-start" onClick={onStop}>{left === 0 ? 'Close the plan' : 'Stop following the plan'}</button>
  </section>
}

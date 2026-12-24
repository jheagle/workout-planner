import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { LoggedLine, LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import type { ExerciseId } from '../../../core/src/records/types'
import type { WorkoutType } from '../../../core/src/records/workoutTypes'
import { removeEntry } from '../data/entries/removeEntry'
import { saveEntry } from '../data/entries/saveEntry'
import { plannedLine } from '../../../core/src/plan/plannedLine'
import type { DateString } from '../../../core/src/dates/types'
import PlannedWorkout from '../plan/PlannedWorkout'
import type { PlannedExercise } from '../plan/types'
import type { FormStart } from './LogForm'
import LogForm from './LogForm'
import TodayEntries from './TodayEntries'

const HEADINGS: Record<WorkoutType, string> = { strength: 'Strength' }

type WorkoutGroupProps = {
  type: WorkoutType,
  exercises: LoggingExercise[],
  /** Every entry of this type on this phone. */
  entries: SavedEntry[],
  onSaved: (entry: SavedEntry) => void,
  onRemoved: (entry: SavedEntry) => void,
  /** The planned day being done, if any. */
  startedDay: DateString | undefined,
  /** Do a planned day, or stop doing one. */
  onStartDay: (day: DateString | undefined) => void
}

/** One type of workout: what's logged today, then the form to add to it. */
export default function WorkoutGroup({ type, exercises, entries, onSaved, onRemoved, startedDay, onStartDay }: WorkoutGroupProps): ReactNode {
  const headingId = useId()
  const [problem, setProblem] = useState('')
  // Its number is the form's key: each Change starts the form over
  const [start, setStart] = useState<{ number: number, from?: FormStart }>({ number: 0 })
  const today = localDate()
  const todayEntries = entries.filter(({ date }) => date === today)

  const remove = async (entry: SavedEntry): Promise<void> => {
    if (!window.confirm('Remove this line?')) return
    try {
      await removeEntry(entry._id)
      setProblem('')
      onRemoved(entry)
    } catch {
      setProblem("Couldn't remove it from this phone. Try again.")
    }
  }

  const log = async (exerciseId: ExerciseId, line: LoggedLine): Promise<void> => {
    onSaved(await saveEntry({ ...line, exercise_id: exerciseId, date: localDate(), type }))
  }
  const change = (planned: PlannedExercise): void => {
    const exercise = exercises.find(({ _id }) => _id === planned.exercise_id)
    if (exercise) setStart(({ number }) => ({ number: number + 1, from: { exercise, line: plannedLine(planned) } }))
  }

  return <section aria-labelledby={headingId} className="grid gap-4">
    <h2 id={headingId} className="text-xl font-semibold">{HEADINGS[type]}</h2>
    <TodayEntries entries={todayEntries} exercises={exercises} onRemove={entry => { void remove(entry) }} />
    <p role="alert">{problem}</p>
    {/* Plans are all strength for now */}
    <PlannedWorkout
      startedDay={startedDay}
      logged={new Set(todayEntries.map(entry => entry.exercise_id))}
      onStart={onStartDay}
      onStop={() => { onStartDay(undefined) }}
      onDone={planned => log(planned.exercise_id, plannedLine(planned))}
      onChange={change}
    />
    <LogForm
      key={start.number}
      start={start.from}
      exercises={exercises}
      entries={entries}
      onSave={(exercise, line) => log(exercise._id, line)}
    />
  </section>
}

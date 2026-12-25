import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { LoggedLine, LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import type { ExerciseId } from '../../../core/src/records/types'
import type { WorkoutType } from '../../../core/src/records/workoutTypes'
import type { ExerciseFilters } from '../data/exercises/readExerciseFilters'
import { removeEntry } from '../data/entries/removeEntry'
import { saveEntry } from '../data/entries/saveEntry'
import { plannedLine } from '../../../core/src/plan/plannedLine'
import type { DateString } from '../../../core/src/dates/types'
import PlannedWorkout from '../plan/PlannedWorkout'
import LogForm from './LogForm'
import TodayEntries from './TodayEntries'

const HEADINGS: Record<WorkoutType, string> = { strength: 'Strength' }

type WorkoutGroupProps = {
  type: WorkoutType,
  exercises: LoggingExercise[],
  /** What the exercise list can be filtered by. */
  filters: ExerciseFilters,
  /** Every entry of this type on this phone. */
  entries: SavedEntry[],
  onSaved: (entry: SavedEntry) => void,
  onRemoved: (entry: SavedEntry) => void,
  /** Stores a new exercise of the user's own. */
  onAddExercise: (name: string) => Promise<LoggingExercise>,
  /** The planned day being done, if any. */
  startedDay: DateString | undefined,
  /** Do a planned day, or stop doing one. */
  onStartDay: (day: DateString | undefined) => void
}

/** One type of workout: what's logged today, then the form to add to it. */
export default function WorkoutGroup({ type, exercises, filters, entries, onSaved, onRemoved, onAddExercise, startedDay, onStartDay }: WorkoutGroupProps): ReactNode {
  const headingId = useId()
  const [problem, setProblem] = useState('')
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

  const log = async (exerciseId: ExerciseId, line: LoggedLine, planned?: ExerciseId): Promise<void> => {
    const instead = planned === undefined || planned === exerciseId ? {} : { instead_of: planned }
    onSaved(await saveEntry({ ...line, exercise_id: exerciseId, date: localDate(), type, ...instead }))
  }

  // What was done for each planned exercise: itself, or another in its place
  const doneFor = new Map(todayEntries.map(({ exercise_id, instead_of }) => [instead_of ?? exercise_id, exercises.find(({ _id }) => _id === exercise_id)]))

  return <section aria-labelledby={headingId} className="grid gap-4">
    <h2 id={headingId} className="text-xl font-semibold">{HEADINGS[type]}</h2>
    <TodayEntries entries={todayEntries} exercises={exercises} onRemove={entry => { void remove(entry) }} />
    <p role="alert">{problem}</p>
    {/* Plans are all strength for now */}
    <PlannedWorkout
      startedDay={startedDay}
      logged={new Map([...doneFor].map(([planned, exercise]) => [planned, exercise?.name ?? 'Unknown exercise']))}
      onStart={onStartDay}
      onStop={() => { onStartDay(undefined) }}
      onDone={planned => log(planned.exercise_id, plannedLine(planned))}
      form={(planned, close) => {
        const exercise = exercises.find(({ _id }) => _id === planned.exercise_id)
        return exercise && <LogForm
          only={{ exercise, line: plannedLine(planned), instead: doneFor.get(exercise._id) }}
          exercises={exercises}
          filters={filters}
          entries={entries}
          onSave={async (chosen, line) => {
            await log(chosen._id, line, exercise._id)
            close()
          }}
        />
      }}
    />
    <LogForm
      exercises={exercises}
      filters={filters}
      entries={entries}
      onSave={(exercise, line) => log(exercise._id, line)}
      onAddExercise={onAddExercise}
    />
  </section>
}

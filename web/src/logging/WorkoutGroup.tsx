import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import type { WorkoutType } from '../../../core/src/records/workoutTypes'
import { removeEntry } from '../data/entries/removeEntry'
import { saveEntry } from '../data/entries/saveEntry'
import LogForm from './LogForm'
import TodayEntries from './TodayEntries'

const HEADINGS: Record<WorkoutType, string> = { strength: 'Strength' }

type WorkoutGroupProps = {
  type: WorkoutType,
  exercises: LoggingExercise[],
  /** Every entry of this type on this phone. */
  entries: SavedEntry[],
  onSaved: (entry: SavedEntry) => void,
  onRemoved: (entry: SavedEntry) => void
}

/** One type of workout: what's logged today, then the form to add to it. */
export default function WorkoutGroup({ type, exercises, entries, onSaved, onRemoved }: WorkoutGroupProps): ReactNode {
  const headingId = useId()
  const [problem, setProblem] = useState('')
  const today = localDate()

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

  return <section aria-labelledby={headingId} className="grid gap-4">
    <h2 id={headingId} className="text-xl font-semibold">{HEADINGS[type]}</h2>
    <TodayEntries entries={entries.filter(({ date }) => date === today)} exercises={exercises} onRemove={entry => { void remove(entry) }} />
    <p role="alert">{problem}</p>
    <LogForm
      exercises={exercises}
      entries={entries}
      onSave={async (exercise, line) => {
        onSaved(await saveEntry({ ...line, exercise_id: exercise._id, date: localDate(), type }))
      }}
    />
  </section>
}

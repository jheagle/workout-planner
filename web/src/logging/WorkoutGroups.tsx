import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import { localDate } from '../../../core/src/dates/localDate'
import type { LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import { workoutTypes } from '../../../core/src/records/workoutTypes'
import { listAllEntries } from '../data/entries/listAllEntries'
import type { ExerciseFilters } from '../data/exercises/readExerciseFilters'
import { readExerciseFilters } from '../data/exercises/readExerciseFilters'
import { readLoggingExercises } from '../data/exercises/readLoggingExercises'
import { saveExercise } from '../data/exercises/saveExercise'
import WorkoutGroup from './WorkoutGroup'

type Loaded = { exercises: LoggingExercise[], filters: ExerciseFilters, entries: SavedEntry[] }

/**
 * Today's workout by type, and the form to log it.
 * @param props.onChanged - Called after a line is saved or removed, or an exercise is added.
 * @param props.startedDay - The planned day being done, if any.
 * @param props.onStartDay - Do a planned day, or stop doing one.
 */
export default function WorkoutGroups({ onChanged, startedDay, onStartDay }: {
  onChanged?: () => void,
  startedDay?: DateString | undefined,
  onStartDay: (day: DateString | undefined) => void
}): ReactNode {
  const [loaded, setLoaded] = useState<Loaded>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let isMounted = true
    Promise.all([readLoggingExercises(localDate()), listAllEntries(), readExerciseFilters()]).then(
      ([exercises, entries, filters]) => { if (isMounted) setLoaded({ exercises, entries, filters }) },
      () => { if (isMounted) setFailed(true) }
    )
    return () => { isMounted = false }
  }, [])

  if (failed) return <p role="alert">Couldn't load your exercises. Close the app and open it again.</p>
  if (!loaded) return <p>Loading your exercises...</p>

  const changeEntries = (change: (entries: SavedEntry[]) => SavedEntry[]): void => {
    setLoaded(current => current && { ...current, entries: change(current.entries) })
    onChanged?.()
  }
  const addExercise = async (name: string): Promise<LoggingExercise> => {
    const { _id } = await saveExercise(name)
    const added: LoggingExercise = { _id, name }
    setLoaded(current => current && { ...current, exercises: [...current.exercises, added].toSorted((a, b) => a.name.localeCompare(b.name, 'en')) })
    onChanged?.()
    return added
  }
  const entriesByType = Object.groupBy(loaded.entries, entry => entry.type)
  // With more types, this will show the ones the user picks and offer the rest
  return workoutTypes.map(type => <WorkoutGroup
    key={type}
    type={type}
    exercises={loaded.exercises}
    filters={loaded.filters}
    startedDay={startedDay}
    onStartDay={onStartDay}
    entries={entriesByType[type] ?? []}
    onSaved={entry => { changeEntries(entries => [...entries, entry]) }}
    onAddExercise={addExercise}
    onRemoved={removed => { changeEntries(entries => entries.filter(({ _id }) => _id !== removed._id)) }}
  />)
}

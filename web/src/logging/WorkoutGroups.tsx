import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import { workoutTypes } from '../../../core/src/records/workoutTypes'
import { listAllEntries } from '../data/entries/listAllEntries'
import { fetchLoggingExercises } from '../data/exercises/fetchLoggingExercises'
import WorkoutGroup from './WorkoutGroup'

type Loaded = { exercises: LoggingExercise[], entries: SavedEntry[] }

/** Today's workout by type, and the form to log it. */
export default function WorkoutGroups(): ReactNode {
  const [loaded, setLoaded] = useState<Loaded>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let isMounted = true
    Promise.all([fetchLoggingExercises(), listAllEntries()]).then(
      ([exercises, entries]) => { if (isMounted) setLoaded({ exercises, entries }) },
      () => { if (isMounted) setFailed(true) }
    )
    return () => { isMounted = false }
  }, [])

  if (failed) return <p role="alert">Couldn't load your exercises. Close the app and open it again.</p>
  if (!loaded) return <p>Loading your exercises...</p>

  const changeEntries = (change: (entries: SavedEntry[]) => SavedEntry[]): void => {
    setLoaded(current => current && { ...current, entries: change(current.entries) })
  }
  const entriesByType = Object.groupBy(loaded.entries, entry => entry.type)
  // With more types, this will show the ones the user picks and offer the rest
  return workoutTypes.map(type => <WorkoutGroup
    key={type}
    type={type}
    exercises={loaded.exercises}
    entries={entriesByType[type] ?? []}
    onSaved={entry => { changeEntries(entries => [...entries, entry]) }}
    onRemoved={removed => { changeEntries(entries => entries.filter(({ _id }) => _id !== removed._id)) }}
  />)
}

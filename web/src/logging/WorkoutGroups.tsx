import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import type { LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import { workoutTypes } from '../../../core/src/records/workoutTypes'
import { listAllEntries } from '../data/entries/listAllEntries'
import type { ExerciseFilters } from '../data/exercises/readExerciseFilters'
import { readExerciseFilters } from '../data/exercises/readExerciseFilters'
import { readLoggingExercises } from '../data/exercises/readLoggingExercises'
import { saveExercise } from '../data/exercises/saveExercise'
import type { Rest } from '../rest/useRest'
import { useToday } from '../screens/useToday'
import WorkoutGroup from './WorkoutGroup'
import { t } from '../text/t'

type Loaded = { exercises: LoggingExercise[], filters: ExerciseFilters, entries: SavedEntry[] }

/**
 * Today's workout by type, and the form to log it.
 * @param props.onChanged - Called after a line is saved, changed or removed, or an exercise is added.
 * @param props.startedDay - The planned day being done, if any.
 * @param props.onStartDay - Do a planned day, or stop doing one.
 * @param props.rest - The rest that starts after each line.
 */
export default function WorkoutGroups({ onChanged, startedDay, onStartDay, rest }: {
  onChanged?: () => void,
  startedDay?: DateString | undefined,
  onStartDay: (day: DateString | undefined) => void,
  rest: Rest
}): ReactNode {
  const today = useToday()
  const [loaded, setLoaded] = useState<Loaded>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let isMounted = true
    Promise.all([readLoggingExercises(today), listAllEntries(), readExerciseFilters()]).then(
      ([exercises, entries, filters]) => { if (isMounted) setLoaded({ exercises, entries, filters }) },
      () => { if (isMounted) setFailed(true) }
    )
    return () => { isMounted = false }
  }, [today])

  if (failed) return <p role="alert">{t('log.loadFailed')}</p>
  if (!loaded) return <p>{t('log.loading')}</p>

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
    rest={rest}
    entries={entriesByType[type] ?? []}
    onSaved={entry => { changeEntries(entries => [...entries, entry]) }}
    onUpdated={updated => { changeEntries(entries => entries.map(entry => entry._id === updated._id ? updated : entry)) }}
    onAddExercise={addExercise}
    onRemoved={removed => { changeEntries(entries => entries.filter(({ _id }) => _id !== removed._id)) }}
  />)
}

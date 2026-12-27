import type { ReactNode } from 'react'
import { useId, useRef, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { LoggedLine, LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import type { ExerciseId } from '../../../core/src/records/types'
import type { WorkoutType } from '../../../core/src/records/workoutTypes'
import type { ExerciseFilters } from '../data/exercises/readExerciseFilters'
import { removeEntry } from '../data/entries/removeEntry'
import { saveEntry } from '../data/entries/saveEntry'
import { plannedLine } from '../../../core/src/plan/plannedLine'
import type { DateString } from '../../../core/src/dates/types'
import Celebration from '../celebration/Celebration'
import { nextCelebration } from '../celebration/nextCelebration'
import PlannedWorkout from '../plan/PlannedWorkout'
import type { Rest } from '../rest/useRest'
import ExampleEntries from './ExampleEntries'
import LogForm from './LogForm'
import TodayEntries from './TodayEntries'
import { t } from '../text/t'
import DailyTip from '../tips/DailyTip'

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
  onStartDay: (day: DateString | undefined) => void,
  /** The rest that starts after each line. */
  rest: Rest
}

/** One type of workout: what's logged today, then the form to add to it. */
export default function WorkoutGroup({ type, exercises, filters, entries, onSaved, onRemoved, onAddExercise, startedDay, onStartDay, rest }: WorkoutGroupProps): ReactNode {
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [problem, setProblem] = useState('')
  /** Whether a planned day is showing; not known until the plan is read. */
  const [isPlanned, setIsPlanned] = useState<boolean>()
  const [celebration, setCelebration] = useState<number>()
  const celebrate = (): void => {
    rest.stop()
    setCelebration(nextCelebration())
  }
  /** The exercise in the form with changed numbers, if they aren't saved. */
  const [unsaved, setUnsaved] = useState<LoggingExercise>()
  // A new key gives an empty form
  const [formVersion, setFormVersion] = useState(0)
  const finish = (): void => {
    if (unsaved && !window.confirm(t('log.confirmUnsaved', { name: unsaved.name }))) return
    setFormVersion(version => version + 1)
    celebrate()
  }
  const today = localDate()
  const todayEntries = entries.filter(({ date }) => date === today)
  // Workouts from before the app aren't entries, but they do give an exercise its last session
  const isNew = todayEntries.length === entries.length && !exercises.some(({ lastSession }) => lastSession)
  const isStart = isNew && entries.length === 0

  const remove = async (entry: SavedEntry): Promise<void> => {
    if (!window.confirm(t('log.confirmRemove'))) return
    try {
      await removeEntry(entry._id)
      setProblem('')
      onRemoved(entry)
    } catch {
      setProblem(t('log.removeFailed'))
    }
  }

  const log = async (exerciseId: ExerciseId, line: LoggedLine, planned?: ExerciseId): Promise<void> => {
    const instead = planned === undefined || planned === exerciseId ? {} : { instead_of: planned }
    onSaved(await saveEntry({ ...line, exercise_id: exerciseId, date: localDate(), type, ...instead }))
    rest.start()
  }

  // What was done for each planned exercise: itself, or another in its place
  const doneFor = new Map(todayEntries.map(({ exercise_id, instead_of }) => [instead_of ?? exercise_id, exercises.find(({ _id }) => _id === exercise_id)]))

  return <section aria-labelledby={headingId} className="flex flex-col gap-4">
    <h2 id={headingId} ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">{t(`log.type.${type}`)}</h2>
    {!isStart && <TodayEntries entries={todayEntries} exercises={exercises} onRemove={entry => { void remove(entry) }} />}
    {isNew && !isStart && <div className="grid gap-3 rounded-xl bg-tint p-4">
      <p>{t('first.done')}</p>
      <a href="#plan" className="link font-semibold">{t('first.seePlan')}</a>
    </div>}
    <p role="alert" className="font-semibold empty:-mt-4">{problem}</p>
    {/* Plans are all strength for now */}
    <PlannedWorkout
      startedDay={startedDay}
      logged={new Map([...doneFor].map(([planned, exercise]) => [planned, exercise?.name ?? t('log.unknownExercise')]))}
      onStart={onStartDay}
      onFound={setIsPlanned}
      onStop={() => { onStartDay(undefined) }}
      onAllDone={celebrate}
      onNext={rest.setNext}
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
      key={formVersion}
      isFirst={isStart}
      exercises={exercises}
      filters={filters}
      entries={entries}
      onSave={(exercise, line) => log(exercise._id, line)}
      onAddExercise={onAddExercise}
      onUnsaved={setUnsaved}
    />
    {isStart && <ExampleEntries />}
    {!isStart && todayEntries.length === 0 && isPlanned === false && <DailyTip date={today} />}
    {/* A planned workout is finished with its last exercise */}
    {todayEntries.length > 0 && !startedDay && <button type="button" className="button-tint" onClick={finish}>{t('celebrate.finish')}</button>}
    {celebration !== undefined && <Celebration
      number={celebration}
      exercises={new Set(todayEntries.map(({ exercise_id }) => exercise_id)).size}
      sets={todayEntries.reduce((sum, { sets = 1 }) => sum + sets, 0)}
      onClose={() => {
        setCelebration(undefined)
        // What was pressed last may be gone, such as the form's Save
        heading.current?.focus()
      }}
    />}
  </section>
}

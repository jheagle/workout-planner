import type { ReactNode } from 'react'
import { useId, useRef, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import { countSets } from '../../../core/src/logging/countSets'
import { isSameSet } from '../../../core/src/logging/isSameSet'
import type { LoggedLine, LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import type { ExerciseId } from '../../../core/src/records/types'
import type { WorkoutType } from '../../../core/src/records/workoutTypes'
import type { ExerciseFilters } from '../data/exercises/readExerciseFilters'
import { rateLastSet } from '../data/entries/rateLastSet'
import { removeEntry } from '../data/entries/removeEntry'
import { saveEntry } from '../data/entries/saveEntry'
import { updateEntry } from '../data/entries/updateEntry'
import { nextSet } from '../../../core/src/plan/nextSet'
import type { ExerciseToDo } from '../../../core/src/plan/exercisesToDo'
import { readFinishedDay, saveFinishedDay } from '../data/plan/finishedDay'
import type { StartedWorkout } from '../data/plan/startedWorkout'
import Celebration from '../celebration/Celebration'
import { nextCelebration } from '../celebration/nextCelebration'
import PlannedWorkout from '../plan/PlannedWorkout'
import LastWorkout from '../plan/LastWorkout'
import type { Rest } from '../rest/useRest'
import ExampleEntries from './ExampleEntries'
import LogForm from './LogForm'
import RepsLeft from './RepsLeft'
import TodayEntries from './TodayEntries'
import { t } from '../text/t'
import DailyTip from '../tips/DailyTip'

type WorkoutGroupProps = {
  /** A new number reads the plan again. */
  version: number,
  type: WorkoutType,
  exercises: LoggingExercise[],
  /** What the exercise list can be filtered by. */
  filters: ExerciseFilters,
  /** Every entry of this type on this phone. */
  entries: SavedEntry[],
  onSaved: (entry: SavedEntry) => void,
  onUpdated: (entry: SavedEntry) => void,
  onRemoved: (entry: SavedEntry) => void,
  /** Stores a new exercise of the user's own. */
  onAddExercise: (name: string) => Promise<LoggingExercise>,
  /** The planned or past day being done, if any. */
  started: StartedWorkout | undefined,
  /** Do a planned or past day, or stop doing one. */
  onStart: (workout: StartedWorkout | undefined) => void,
  /** The rest that starts after each line. */
  rest: Rest
}

/** One type of workout: what's logged today, then the form to add to it. */
export default function WorkoutGroup({ version, type, exercises, filters, entries, onSaved, onUpdated, onRemoved, onAddExercise, started, onStart, rest }: WorkoutGroupProps): ReactNode {
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [problem, setProblem] = useState('')
  /** Whether a planned day is showing; not known until the plan is read. */
  const [isPlanned, setIsPlanned] = useState<boolean>()
  const [celebration, setCelebration] = useState<number>()
  /** The planned or past day that was just finished, to open again for one more set. */
  const [closed, setClosed] = useState<StartedWorkout>()
  /** The exercise to do that the last set was logged for. */
  const [recent, setRecent] = useState<ExerciseId>()
  const [finishedDay, setFinishedDay] = useState(readFinishedDay)
  /** The workout is finished, so it's closed too, also when the app is opened again later. */
  const celebrate = (): void => {
    rest.stop()
    saveFinishedDay(true)
    setFinishedDay(localDate())
    setClosed(started)
    onStart(undefined)
    setCelebration(nextCelebration())
  }
  /** Something more was logged: it can be finished again. */
  const goOn = (): void => {
    saveFinishedDay(false)
    setFinishedDay(null)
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
  const closeCelebration = (): void => {
    setCelebration(undefined)
    // What was pressed last may be gone, such as the form's Save
    heading.current?.focus()
  }
  const today = localDate()
  const isFinished = finishedDay === today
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
    const saved = await saveEntry({ ...line, exercise_id: exerciseId, date: localDate(), type, ...instead })
    goOn()
    onSaved(saved)
    setRecent(planned)
    rest.start()
  }

  // What was done today for each planned exercise: itself, or another in its place
  const doneFor = Map.groupBy(todayEntries, ({ exercise_id, instead_of }) => instead_of ?? exercise_id)
  const nameOf = (id: ExerciseId): string => exercises.find(({ _id }) => _id === id)?.name ?? t('log.unknownExercise')

  /** One more set, like the one before. The same again counts up its line, so three sets are '3 x 8'. */
  const logSet = async (planned: ExerciseToDo): Promise<void> => {
    const lines = doneFor.get(planned.exercise_id) ?? []
    const last = lines.at(-1)
    const set = nextSet(planned, lines)
    if (last && isSameSet(last, set)) {
      const updated = await updateEntry(last._id, { ...last, sets: countSets([last, set]) })
      goOn()
      onUpdated(updated)
      setRecent(planned.exercise_id)
      rest.start()
    } else await log(last?.exercise_id ?? planned.exercise_id, set, planned.exercise_id)
  }
  /** Take back the last set, after a tap by mistake. */
  const undoSet = async (planned: ExerciseToDo): Promise<void> => {
    const last = doneFor.get(planned.exercise_id)?.at(-1)
    if (!last) return
    const sets = countSets([last]) - 1
    if (sets > 0) onUpdated(await updateEntry(last._id, { ...last, sets }))
    else {
      await removeEntry(last._id)
      onRemoved(last)
    }
    rest.stop()
  }
  /** How many reps were in reserve in the last set of an exercise to do. */
  const rate = async (planned: ExerciseId, rir: number | undefined): Promise<void> => {
    const { updated, added, removed } = await rateLastSet(doneFor.get(planned) ?? [], rir)
    updated.forEach(onUpdated)
    if (added) onSaved(added)
    if (removed) onRemoved(removed)
  }
  const recentSet = recent && doneFor.get(recent)?.at(-1)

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
      version={version}
      started={started}
      isFinished={isFinished}
      logged={new Map([...doneFor].map(([planned, lines]) => [planned, { name: nameOf(lines.at(-1)?.exercise_id ?? planned), lines }]))}
      onStart={onStart}
      onFound={setIsPlanned}
      onStop={() => { onStart(undefined) }}
      onAllDone={celebrate}
      onNext={rest.setNext}
      onSet={logSet}
      onAllSets={async planned => { for (const line of planned.lines) await log(planned.exercise_id, line, planned.exercise_id) }}
      onUndo={undoSet}
      onRate={(planned, rir) => rate(planned.exercise_id, rir)}
      form={(planned, close) => {
        const exercise = exercises.find(({ _id }) => _id === planned.exercise_id)
        if (!exercise) return null
        const lines = doneFor.get(exercise._id) ?? []
        const doing = exercises.find(({ _id }) => _id === lines.at(-1)?.exercise_id) ?? exercise
        return <LogForm
          only={{ exercise, line: nextSet(planned, []), next: { exercise: doing, line: nextSet(planned, lines) }, isAgain: started?.from === 'past' }}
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
    {!isStart && todayEntries.length === 0 && !started && isPlanned === false && <LastWorkout onStart={date => { onStart({ from: 'past', date }) }} />}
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
    {todayEntries.length > 0 && !started && !isFinished && <button type="button" className="button-tint" onClick={finish}>{t('celebrate.finish')}</button>}
    {celebration !== undefined && <Celebration
      number={celebration}
      exercises={new Set(todayEntries.map(({ exercise_id }) => exercise_id)).size}
      sets={countSets(todayEntries)}
      onClose={closeCelebration}
      onMore={closed && (() => {
        closeCelebration()
        onStart(closed)
      })}
    >
      {/* The last set closes the workout, so it's asked here */}
      {closed && recentSet && recentSet.seconds === undefined && <RepsLeft
        legend={t('repsLeft.legendLast', { name: nameOf(recentSet.exercise_id) })}
        value={recentSet.rir}
        onChange={rir => { rate(recent, rir).catch(() => { setProblem(t('plan.rateFailed')) }) }}
      />}
    </Celebration>}
  </section>
}

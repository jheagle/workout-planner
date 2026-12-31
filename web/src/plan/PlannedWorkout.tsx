import type { ReactNode } from 'react'
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import { countSets } from '../../../core/src/logging/countSets'
import type { ExerciseToDo } from '../../../core/src/plan/exercisesToDo'
import type { ExerciseId } from '../../../core/src/records/types'
import type { WorkoutToDo } from '../data/plan/readWorkoutToDo'
import { readWorkoutToDo } from '../data/plan/readWorkoutToDo'
import type { StartedWorkout } from '../data/plan/startedWorkout'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import ExampleTag from './ExampleTag'
import { formatDay } from './format/formatDay'
import { formatPlannedDay } from './format/formatPlannedDay'
import type { DoneExercise } from './PlannedExerciseItem'
import PlannedExerciseItem from './PlannedExerciseItem'
import WorkoutSummary from './WorkoutSummary'
import { t } from '../text/t'

type PlannedWorkoutProps = {
  /** A new number reads the plan again. */
  version: number,
  /** The planned or past day being done; without one, it only offers today's plan. */
  started: StartedWorkout | undefined,
  /** Whether today's workout is finished. Then today's plan isn't offered, also when some of it was skipped. */
  isFinished: boolean,
  /** What was done today for each exercise to do. */
  logged: ReadonlyMap<ExerciseId, DoneExercise>,
  onStart: (workout: StartedWorkout) => void,
  onStop: () => void,
  /** Called once the day is read, with whether there is one to show. */
  onFound?: (isFound: boolean) => void,
  /** Called when the last set that was left gets logged, not when it's opened with everything done. */
  onAllDone: () => void,
  /** Called with the next set and its exercise, while a day is being done. */
  onNext?: (next: string | undefined) => void,
  /** Log the next set of it, like the one before. */
  onSet: (exercise: ExerciseToDo) => Promise<void>,
  /** Log all of it as it says. */
  onAllSets: (exercise: ExerciseToDo) => Promise<void>,
  /** Take back its last set. */
  onUndo: (exercise: ExerciseToDo) => Promise<void>,
  /** Say how many reps were in reserve in its last set. */
  onRate: (exercise: ExerciseToDo, rir: number | undefined) => Promise<void>,
  /** The form to log a set another way, or another one in its place. It calls close once that's saved. */
  form: (exercise: ExerciseToDo, close: () => void) => ReactNode
}

/** A planned day, or a past one to do again, as a list to tick off while training, set by set. Nothing is logged until it's ticked, or saved from the form. */
export default function PlannedWorkout({ version, started, isFinished, logged, onStart, onStop, onFound, onAllDone, onNext, onSet, onAllSets, onUndo, onRate, form }: PlannedWorkoutProps): ReactNode {
  const [toDo, setToDo] = useState<WorkoutToDo>()
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const id = useId()
  const [openId, setOpenId] = useState<ExerciseId>()
  const [closedId, setClosedId] = useState<ExerciseId>()
  /** The exercise of the last set logged. */
  const [recentId, setRecentId] = useState<ExerciseId>()
  // The form under it is gone: go back to its exercise, or the list would have moved under the user
  useEffect(() => { if (closedId) document.getElementById(`${id}-${closedId}`)?.focus() }, [id, closedId])
  const { from, date }: StartedWorkout = started ?? { from: 'plan', date: localDate() }

  const found = useEffectEvent((read: WorkoutToDo | undefined) => {
    setToDo(read)
    onFound?.((read?.exercises.length ?? 0) > 0)
  })
  useEffect(() => {
    let isMounted = true
    readWorkoutToDo({ from, date }).then(
      read => { if (isMounted) found(read) },
      // The other screens say so when it can't be read. Logging works without it
      () => { if (isMounted) found(undefined) }
    )
    return () => { isMounted = false }
  }, [from, date, version])

  const isRead = toDo?.date === date && toDo.from === from
  const exercises = isRead ? toDo.exercises : []
  const setsDone = ({ exercise_id }: ExerciseToDo): number => countSets(logged.get(exercise_id)?.lines ?? [])
  const isLeft = (exercise: ExerciseToDo): boolean => setsDone(exercise) < countSets(exercise.lines)
  const left = exercises.reduce((sum, exercise) => sum + Math.max(0, countSets(exercise.lines) - setsDone(exercise)), 0)
  // Only while a day is being done
  const doing = started && isRead ? `${from} ${date}` : undefined
  const before = useRef<{ doing: string | undefined, left: number }>({ doing: undefined, left: 0 })
  const allDone = useEffectEvent(onAllDone)
  useEffect(() => {
    if (doing && before.current.doing === doing && before.current.left > 0 && left === 0) allDone()
    before.current = { doing, left }
  }, [doing, left])

  // The one that's going, then one that was started before the app closed, then the first that's left
  const current = exercises.find(exercise => exercise.exercise_id === recentId && isLeft(exercise)) ??
    exercises.find(exercise => setsDone(exercise) > 0 && isLeft(exercise)) ??
    exercises.find(isLeft)
  const next = doing && current && t('plan.nextSet', { number: setsDone(current) + 1, count: countSets(current.lines), name: current.name })
  const tellNext = useEffectEvent((name: string | undefined) => { onNext?.(name) })
  useEffect(() => { tellNext(next) }, [next])

  if (!isRead || exercises.length === 0) return null
  const { day } = toDo
  if (!started) {
    // Done already: nothing to offer
    if (isFinished || left === 0 || !day) return null
    return <div className="card grid gap-3">
      <div className="grid gap-1">
        <h3 className="text-sm text-muted">{t('plan.today')}</h3>
        <WorkoutSummary day={day} withTop />
      </div>
      <button type="button" className="button-tint" onClick={() => { onStart({ from: 'plan', date }) }}>{t('plan.do')}</button>
    </div>
  }

  const change = async (exercise: ExerciseToDo, save: (exercise: ExerciseToDo) => Promise<void>, failed: string): Promise<void> => {
    if (saving) return
    setSaving(true)
    setProblem('')
    try {
      await save(exercise)
      setRecentId(exercise.exercise_id)
    } catch {
      setProblem(failed)
    } finally {
      setSaving(false)
    }
  }
  const unit = readPreferredUnit()

  return <section aria-label={t(day ? 'plan.label' : 'again.label')} className="card flex flex-col gap-3">
    <h3 className="font-semibold">{day ? formatPlannedDay(day) : t('again.title', { day: formatDay(date) })}</h3>
    {day?.isExample && <ExampleTag />}
    <ol className="divide-y divide-rule">
      {exercises.map(exercise => {
        const exerciseId = exercise.exercise_id
        const isOpen = openId === exerciseId
        return <PlannedExerciseItem
          key={exerciseId}
          exercise={exercise}
          done={logged.get(exerciseId)}
          unit={unit}
          isCurrent={exercise === current}
          isRecent={exerciseId === recentId}
          isSaving={saving}
          changeId={`${id}-${exerciseId}`}
          onSet={() => { void change(exercise, onSet, t('plan.saveFailed')) }}
          onAllSets={() => { void change(exercise, onAllSets, t('plan.saveFailed')) }}
          onUndo={() => { void change(exercise, onUndo, t('plan.undoFailed')) }}
          onRate={rir => { void change(exercise, rated => onRate(rated, rir), t('plan.rateFailed')) }}
          onToggleForm={() => {
            setOpenId(isOpen ? undefined : exerciseId)
            setClosedId(undefined)
          }}
          form={isOpen && form(exercise, () => {
            setOpenId(undefined)
            setClosedId(exerciseId)
            setRecentId(exerciseId)
          })}
        />
      })}
    </ol>
    <p role="status" className="text-sm text-muted">{left === 0 ? t('plan.allDone') : t('plan.left', { count: left })}</p>
    <p role="alert" className="font-semibold empty:-mt-3">{problem}</p>
    <button type="button" className="button-quiet -ms-3 self-start" onClick={onStop}>{t(left === 0 ? 'plan.close' : 'plan.stop')}</button>
  </section>
}

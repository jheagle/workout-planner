import type { ReactNode } from 'react'
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { DateString } from '../../../core/src/dates/types'
import { countSets } from '../../../core/src/logging/countSets'
import type { ExerciseId } from '../../../core/src/records/types'
import { readPlannedDays } from '../data/plan/readPlannedDays'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { formatPlannedDay } from './format/formatPlannedDay'
import type { DoneExercise } from './PlannedExerciseItem'
import PlannedExerciseItem from './PlannedExerciseItem'
import type { PlannedDay, PlannedExercise } from './types'
import WorkoutSummary from './WorkoutSummary'
import { t } from '../text/t'

type PlannedWorkoutProps = {
  /** The planned day being done; without one, it only offers today's. */
  startedDay: DateString | undefined,
  /** What was done today for each planned exercise. */
  logged: ReadonlyMap<ExerciseId, DoneExercise>,
  onStart: (day: DateString) => void,
  onStop: () => void,
  /** Called once the plan is read, with whether there is a planned day to show. */
  onFound?: (isFound: boolean) => void,
  /** Called when the last set that was left gets logged, not when it's opened with everything done. */
  onAllDone: () => void,
  /** Called with the next set and its exercise, while a day is being done. */
  onNext?: (next: string | undefined) => void,
  /** Log the next set of it, like the one before. */
  onSet: (exercise: PlannedExercise) => Promise<void>,
  /** Log all of it as planned. */
  onAllSets: (exercise: PlannedExercise) => Promise<void>,
  /** Take back its last set. */
  onUndo: (exercise: PlannedExercise) => Promise<void>,
  /** The form to log a set another way, or another one in its place. It calls close once that's saved. */
  form: (exercise: PlannedExercise, close: () => void) => ReactNode
}

/** A planned day as a list to tick off while training, set by set. Nothing is logged until it's ticked, or saved from the form. */
export default function PlannedWorkout({ startedDay, logged, onStart, onStop, onFound, onAllDone, onNext, onSet, onAllSets, onUndo, form }: PlannedWorkoutProps): ReactNode {
  const [day, setDay] = useState<PlannedDay>()
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const id = useId()
  const [openId, setOpenId] = useState<ExerciseId>()
  const [closedId, setClosedId] = useState<ExerciseId>()
  /** The exercise of the last set logged. */
  const [recentId, setRecentId] = useState<ExerciseId>()
  // The form under it is gone: go back to its exercise, or the list would have moved under the user
  useEffect(() => { if (closedId) document.getElementById(`${id}-${closedId}`)?.focus() }, [id, closedId])
  const date = startedDay ?? localDate()

  const found = useEffectEvent((read: PlannedDay | undefined) => {
    setDay(read)
    onFound?.((read?.exercises?.length ?? 0) > 0)
  })
  useEffect(() => {
    let isMounted = true
    readPlannedDays(date).then(
      days => { if (isMounted) found(days.find(each => each.date === date)) },
      // The Plan screen says so when the plan can't be read. Logging works without it
      () => { if (isMounted) found(undefined) }
    )
    return () => { isMounted = false }
  }, [date])

  const exercises = day?.exercises ?? []
  const setsDone = ({ exercise_id }: PlannedExercise): number => countSets(logged.get(exercise_id)?.lines ?? [])
  const isLeft = (exercise: PlannedExercise): boolean => setsDone(exercise) < exercise.sets
  const left = exercises.reduce((sum, exercise) => sum + Math.max(0, exercise.sets - setsDone(exercise)), 0)
  // Only while a day is being done
  const doing = startedDay && day?.date === date ? date : undefined
  const before = useRef<{ doing: DateString | undefined, left: number }>({ doing: undefined, left: 0 })
  const allDone = useEffectEvent(onAllDone)
  useEffect(() => {
    if (doing && before.current.doing === doing && before.current.left > 0 && left === 0) allDone()
    before.current = { doing, left }
  }, [doing, left])

  // The one that's going, then one that was started before the app closed, then the first that's left
  const current = exercises.find(exercise => exercise.exercise_id === recentId && isLeft(exercise)) ??
    exercises.find(exercise => setsDone(exercise) > 0 && isLeft(exercise)) ??
    exercises.find(isLeft)
  const next = doing && current && t('plan.nextSet', { number: setsDone(current) + 1, count: current.sets, name: current.name })
  const tellNext = useEffectEvent((name: string | undefined) => { onNext?.(name) })
  useEffect(() => { tellNext(next) }, [next])

  if (!day || day.date !== date || exercises.length === 0) return null
  if (!startedDay) {
    // Done already: nothing to offer
    if (left === 0) return null
    return <div className="card grid gap-3">
      <div className="grid gap-1">
        <h3 className="text-sm text-muted">{t('plan.today')}</h3>
        <WorkoutSummary day={day} withTop />
      </div>
      <button type="button" className="button-tint" onClick={() => { onStart(day.date) }}>{t('plan.do')}</button>
    </div>
  }

  const change = async (exercise: PlannedExercise, save: (exercise: PlannedExercise) => Promise<void>, failed: string): Promise<void> => {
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

  return <section aria-label={t('plan.label')} className="card flex flex-col gap-3">
    <h3 className="font-semibold">{formatPlannedDay(day)}</h3>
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
          canUndo={exerciseId === recentId}
          isSaving={saving}
          changeId={`${id}-${exerciseId}`}
          onSet={() => { void change(exercise, onSet, t('plan.saveFailed')) }}
          onAllSets={() => { void change(exercise, onAllSets, t('plan.saveFailed')) }}
          onUndo={() => { void change(exercise, onUndo, t('plan.undoFailed')) }}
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

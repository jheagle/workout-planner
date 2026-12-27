import type { ReactNode } from 'react'
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { DateString } from '../../../core/src/dates/types'
import type { ExerciseId } from '../../../core/src/records/types'
import { readPlannedDays } from '../data/plan/readPlannedDays'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { formatPlannedDay } from './format/formatPlannedDay'
import type { PlannedDay, PlannedExercise } from './types'
import PlannedExerciseLine from './PlannedExerciseLine'
import WorkoutSummary from './WorkoutSummary'
import { t } from '../text/t'

type PlannedWorkoutProps = {
  /** The planned day being done; without one, it only offers today's. */
  startedDay: DateString | undefined,
  /** The exercises done today, each with the name of what was done: its own, or another's done in its place. */
  logged: ReadonlyMap<ExerciseId, string>,
  onStart: (day: DateString) => void,
  onStop: () => void,
  /** Called once the plan is read, with whether there is a planned day to show. */
  onFound?: (isFound: boolean) => void,
  /** Called when the last exercise that was left gets logged, not when it's opened with everything done. */
  onAllDone: () => void,
  /** Called with the name of the first exercise that's left, while a day is being done. */
  onNext?: (name: string | undefined) => void,
  /** Log it as planned. */
  onDone: (exercise: PlannedExercise) => Promise<void>,
  /** The form to log one exercise another way, or another one in its place. It calls close once that's saved. */
  form: (exercise: PlannedExercise, close: () => void) => ReactNode
}

/** A planned day as a list to tick off while training. Nothing is logged until it's ticked, or saved from the form. */
export default function PlannedWorkout({ startedDay, logged, onStart, onStop, onFound, onAllDone, onNext, onDone, form }: PlannedWorkoutProps): ReactNode {
  const [day, setDay] = useState<PlannedDay>()
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const id = useId()
  const [openId, setOpenId] = useState<ExerciseId>()
  const [closedId, setClosedId] = useState<ExerciseId>()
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
  const left = exercises.filter(({ exercise_id }) => !logged.has(exercise_id)).length
  // Only while a day is being done
  const doing = startedDay && day?.date === date ? date : undefined
  const before = useRef<{ doing: DateString | undefined, left: number }>({ doing: undefined, left: 0 })
  const allDone = useEffectEvent(onAllDone)
  useEffect(() => {
    if (doing && before.current.doing === doing && before.current.left > 0 && left === 0) allDone()
    before.current = { doing, left }
  }, [doing, left])

  const next = doing && exercises.find(({ exercise_id }) => !logged.has(exercise_id))?.name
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

  const done = async (exercise: PlannedExercise): Promise<void> => {
    if (saving) return
    setSaving(true)
    setProblem('')
    try {
      await onDone(exercise)
    } catch {
      setProblem(t('plan.saveFailed'))
    } finally {
      setSaving(false)
    }
  }
  const unit = readPreferredUnit()

  return <section aria-label={t('plan.label')} className="card flex flex-col gap-3">
    <h3 className="font-semibold">{formatPlannedDay(day)}</h3>
    <ol className="divide-y divide-rule">
      {exercises.map(exercise => {
        const { exercise_id: exerciseId, name } = exercise
        const isLogged = logged.has(exerciseId)
        const isOpen = openId === exerciseId
        const action = isOpen ? t('plan.cancel') : isLogged ? t('plan.addLine') : t('plan.change')
        return <li key={exerciseId} className="grid gap-2 py-3">
          <PlannedExerciseLine exercise={exercise} unit={unit} />
          <span className="flex flex-wrap items-center gap-2">
            {isLogged && <span className="me-2 font-semibold text-accent">{t(logged.get(exerciseId) === name ? 'plan.logged' : 'plan.loggedOther', { name: logged.get(exerciseId) ?? '' })}</span>}
            {!isLogged && !isOpen && <button type="button" className="button-tint" aria-label={t('plan.action', { action: t('plan.asPlanned'), name })} aria-disabled={saving} onClick={() => { void done(exercise) }}>{t('plan.asPlanned')}</button>}
            <button
              id={`${id}-${exerciseId}`}
              type="button"
              className="button-quiet"
              aria-label={t('plan.action', { action, name })}
              aria-expanded={isOpen}
              onClick={() => {
                setOpenId(isOpen ? undefined : exerciseId)
                setClosedId(undefined)
              }}
            >{action}</button>
          </span>
          {isOpen && <div className="my-2 border-s-4 border-rule ps-3">{form(exercise, () => {
            setOpenId(undefined)
            setClosedId(exerciseId)
          })}</div>}
        </li>
      })}
    </ol>
    <p role="status" className="text-sm text-muted">{left === 0 ? t('plan.allDone') : t('plan.left', { count: left })}</p>
    <p role="alert" className="font-semibold empty:-mt-3">{problem}</p>
    <button type="button" className="button-quiet -ms-3 self-start" onClick={onStop}>{t(left === 0 ? 'plan.close' : 'plan.stop')}</button>
  </section>
}

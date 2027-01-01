import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import type { PlannedDay, PlannedExercise } from './types'
import { formatPlannedDay } from './format/formatPlannedDay'
import type { WeightUnit } from '../../../core/src/units/types'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import type { DateString } from '../../../core/src/dates/types'
import { localDate } from '../../../core/src/dates/localDate'
import { readWaitingPlan } from '../data/plan/waitingPlan'
import { readPlannedDays } from '../data/plan/readPlannedDays'
import { formatPlannedAmount } from './format/formatPlannedAmount'
import PlannedExerciseLine from './PlannedExerciseLine'
import WorkoutSummary from './WorkoutSummary'
import { t } from '../text/t'
import { serverAddress } from '../data/account/serverAddress'
import PlanQuestions from '../planQuestions/PlanQuestions'
import PlanningLater from './PlanningLater'

/** A longer list than this starts closed. */
const SHORT_LIST = 3

/** How many days show at first. */
const FIRST_DAYS = 2
/** How many more each time. */
const MORE_DAYS = 4

function PlannedExercisesList({ day, preferredUnit }: { day: PlannedDay; preferredUnit: WeightUnit }): ReactNode {
  const [isOpen, setIsOpen] = useState(false)
  const { date, exercises = [] } = day
  if (exercises.length === 0) {
    return <p className="text-muted">{t('plan.noExercises')}</p>
  }
  const isLong = exercises.length > SHORT_LIST
  const action = isOpen ? t('plan.showLess') : t('plan.showAll', { count: exercises.length })
  return <div className="grid gap-1">
    <WorkoutSummary day={day} withTop={isLong && !isOpen} />
    {(isOpen || !isLong) && <ol className="divide-y divide-rule">
      {exercises.map(
        (exercise: PlannedExercise): ReactNode =>
          <li key={exercise.exercise_id} className="py-2"><PlannedExerciseLine name={exercise.name} equipment={exercise.equipment} amount={formatPlannedAmount(exercise, preferredUnit)} /></li>
      )}
    </ol>}
    {isLong && <button
      type="button"
      className="button-quiet -ms-3 justify-self-start"
      aria-label={t('plan.listOf', { action, date })}
      aria-expanded={isOpen}
      onClick={() => { setIsOpen(!isOpen) }}
    >{action}</button>}
  </div>
}

type NextWorkoutsProps = {
  /** A new number reads the plan again, after it changed. */
  version?: number,
  /** Do this planned day now. */
  onStart: (day: DateString) => void,
  /** They have another plan now, so it has to be read again. */
  onPlanned: () => void,
  /** Called with how many days are planned, each time they're read. Keep it the same function: a new one reads them again. */
  onLoaded?: ((days: number) => void) | undefined
}

function PlannedDayList({ version = 0, onStart, onPlanned, onLoaded }: NextWorkoutsProps): ReactNode {
  const [plannedDays, setPlannedDays] = useState<PlannedDay[]>([])
  const [shown, setShown] = useState(FIRST_DAYS)
  const list = useRef<HTMLDivElement>(null)
  /** A plan was used just now, and isn't read yet. */
  const isUsed = useRef(false)
  // They come back to a plan that's being made
  const [isReplanning, setIsReplanning] = useState(() => readWaitingPlan() !== undefined)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Track if the component is still mounted to prevent memory leaks/race conditions
    let isMounted = true

    async function loadData(): Promise<void> {
      try {
        const days = await readPlannedDays(localDate())

        if (isMounted) {
          setPlannedDays(days)
          onLoaded?.(days.length)
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : String(err))
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    void loadData()

    // Cleanup function runs if the component unmounts before the Promise finishes
    return () => {
      isMounted = false
    }
  }, [version, onLoaded])

  // The button may be gone after the last days, so the focus goes to the first new one
  useEffect(() => {
    if (shown > FIRST_DAYS) list.current?.querySelectorAll('h3')[shown - MORE_DAYS]?.focus()
  }, [shown])

  // The questions are gone once a plan is used, so the focus goes to its first day
  useEffect(() => {
    if (!isUsed.current || plannedDays.length === 0) return
    isUsed.current = false
    list.current?.querySelector('h3')?.focus()
  }, [plannedDays])

  if (loading) {
    return <p>{t('plan.loading')}</p>
  }
  if (error) {
    // Let's not show these system errors to the user, but worth considering logging someplace perhaps.
    // But it could also just mean they are offline and not cached which is not an error.
    // return <p>Error: {error}</p>
    return <p>{t('plan.loadFailed')}</p>
  }

  const preferredUnit = readPreferredUnit()
  const questions = <PlanQuestions version={version} plannedUntil={plannedDays.at(-1)?.date} onUsed={() => {
    isUsed.current = true
    setIsReplanning(false)
    setShown(FIRST_DAYS)
    onPlanned()
  }} />

  return plannedDays.length
    ? <div ref={list} className="grid gap-4">{plannedDays.slice(0, shown).map(
      (plannedDay: PlannedDay, index): ReactNode => {
        return <article key={plannedDay.date} className="card grid gap-3">
          <h3 tabIndex={-1} className="font-semibold">{formatPlannedDay(plannedDay)}</h3>
          <PlannedExercisesList day={plannedDay} preferredUnit={preferredUnit} />
          {(plannedDay.exercises ?? []).length > 0 && <button
            type="button"
            // The next one is the one to do
            className={index === 0 ? 'button-main' : 'button-tint'}
            aria-label={t('plan.doDay', { date: plannedDay.date })}
            onClick={() => { onStart(plannedDay.date) }}
          >{t('plan.do')}</button>}
        </article>
      }
    )}
      {plannedDays.length > shown && <button
        type="button"
        className="button-quiet -ms-3 justify-self-start"
        onClick={() => { setShown(shown + MORE_DAYS) }}
      >{t('plan.moreDays')}</button>}
      {serverAddress() && <button
        type="button"
        className="button-quiet -ms-3 justify-self-start"
        aria-expanded={isReplanning}
        onClick={() => { setIsReplanning(!isReplanning) }}
      >{t('plan.new')}</button>}
      {isReplanning && questions}
    </div>
    // The planner needs the server, so a build without one can't make a plan (WP-56)
    : serverAddress() ? questions : <PlanningLater />
}

/** The next days of the user's plan. */
export default function NextWorkouts({ version = 0, onStart, onPlanned, onLoaded }: NextWorkoutsProps): ReactNode {
  // Consider flag for subscribed (canUsePlans)
  return <section className="grid gap-4">
    <h2 className="text-xl font-semibold">{t('plan.next')}</h2>
    <PlannedDayList version={version} onStart={onStart} onPlanned={onPlanned} onLoaded={onLoaded} />
  </section>
}

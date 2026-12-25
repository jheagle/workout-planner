import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { PlannedDay, PlannedExercise } from './types'
import { formatPlannedDay } from './format/formatPlannedDay'
import type { WeightUnit } from '../../../core/src/units/types'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import type { DateString } from '../../../core/src/dates/types'
import { localDate } from '../../../core/src/dates/localDate'
import { readPlannedDays } from '../data/plan/readPlannedDays'
import PlannedExerciseLine from './PlannedExerciseLine'
import WorkoutSummary from './WorkoutSummary'
import { t } from '../text/t'
import PlanningLater from './PlanningLater'

/** A longer list than this starts closed. */
const SHORT_LIST = 3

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
          <li key={exercise.exercise_id} className="py-2"><PlannedExerciseLine exercise={exercise} unit={preferredUnit} /></li>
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
  /** Called with how many days are planned, each time they're read. Keep it the same function: a new one reads them again. */
  onLoaded?: ((days: number) => void) | undefined
}

function PlannedDayList({ version, onStart, onLoaded }: NextWorkoutsProps): ReactNode {
  const [plannedDays, setPlannedDays] = useState<PlannedDay[]>([])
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

  return plannedDays.length
    ? plannedDays.map(
      (plannedDay: PlannedDay, index): ReactNode => {
        return <article key={plannedDay.date} className="card grid gap-3">
          <h3 className="font-semibold">{formatPlannedDay(plannedDay)}</h3>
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
    )
    : <PlanningLater />
}

/** The next days of the user's plan. */
export default function NextWorkouts({ version = 0, onStart, onLoaded }: NextWorkoutsProps): ReactNode {
  // Consider flag for subscribed (canUsePlans)
  return <section className="grid gap-4">
    <h2 className="text-xl font-semibold">{t('plan.next')}</h2>
    <PlannedDayList version={version} onStart={onStart} onLoaded={onLoaded} />
  </section>
}

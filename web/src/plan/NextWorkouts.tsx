import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { PlannedDay, PlannedExercise } from './types'
import { formatPlannedDay } from './format/formatPlannedDay'
import { formatPlannedExercise } from './format/formatPlannedExercise'
import type { WeightUnit } from '../../../core/src/units/types'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { localDate } from '../../../core/src/dates/localDate'
import { readPlannedDays } from '../data/plan/readPlannedDays'

function PlannedExercisesList({ plannedExercises = [], preferredUnit }: { plannedExercises?: PlannedExercise[] | undefined; preferredUnit: WeightUnit }): ReactNode {
  if (plannedExercises.length === 0) {
    return <p>No exercises planned</p>
  }
  return <ol>
    {plannedExercises.map(
      (exercise: PlannedExercise): ReactNode =>
        <li key={exercise.name}>{formatPlannedExercise(exercise, preferredUnit)}</li>
    )}
  </ol>
}

function PlannedDayList({ version }: { version: number }): ReactNode {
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
  }, [version])

  if (loading) {
    return <p>Loading...</p>
  }
  if (error) {
    // Let's not show these system errors to the user, but worth considering logging someplace perhaps.
    // But it could also just mean they are offline and not cached which is not an error.
    // return <p>Error: {error}</p>
    return <p>Unable to load plans.</p>
  }

  const preferredUnit = readPreferredUnit()

  // Each workout should have a button to "Begin workout" which loads the workout logging screen with the template of the prescribed plan loaded.
  return plannedDays.length
    ? plannedDays.map(
      (plannedDay: PlannedDay): ReactNode => {
        return <article key={plannedDay.date} className="grid gap-1 pb-4">
          <h3 className="font-semibold">{formatPlannedDay(plannedDay)}</h3>
          <PlannedExercisesList plannedExercises={plannedDay.exercises} preferredUnit={preferredUnit} />
        </article>
      }
    )
    : <p>No plan saved yet</p>
}

/**
 * The next days of the user's plan.
 * @param props.version - A new number reads the plan again, after it changed.
 */
export default function NextWorkouts({ version = 0 }: { version?: number }): ReactNode {
  // Consider flag for subscribed (canUsePlans)
  return <section className="grid gap-2">
    <h2 className="text-xl font-semibold">Next planned workouts</h2>
    <PlannedDayList version={version} />
  </section>
}

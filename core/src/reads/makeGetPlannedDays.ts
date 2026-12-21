import type { DateString } from '../dates/types.ts'
import type { Exercise, ExerciseId, PlannedDay, PlannedExercise } from '../records/types.ts'
import type { doQuery } from './createReads.ts'
import { makeQuoteId, type applyQuote } from './makeQuoteId.ts'
import { readRows } from './readRows.ts'

/** A planned_workouts row, as read. */
type PlannedWorkout = PlannedExercise & Pick<PlannedDay, 'date' | 'week' | 'kind'> & {
  exercise_id: ExerciseId,
  order: number
}

/**
 * The next days of the active plan, from a date on: each day's planned exercises in order, with their names.
 * Empty when there is no saved plan.
 * @param from - 'YYYY-MM-DD', usually today
 * @param days - how many planned days to return
 */
export const makeGetPlannedDays = ({ query, quote }: { query: doQuery, quote: applyQuote }) => async (from: DateString, days = 2): Promise<PlannedDay[]> => {
  const quoteId = makeQuoteId(quote)
  const [plan] = await readRows<{ _id: string }>(query, "read plans where status = 'active'")
  if (!plan) return []
  const [workouts, exercises] = await Promise.all([
    readRows<PlannedWorkout>(query, `read planned_workouts where plan_id = ${String(quoteId(plan._id))}`),
    readRows<Exercise>(query, 'read exercises')
  ])
  const names = new Map(exercises.map(exercise => [exercise._id, exercise.name]))
  const byDate = new Map<string, PlannedDay & { exercises: PlannedExercise[] }>()
  workouts
    .filter(workout => workout.date >= from)
    .sort((first, second) => first.date.localeCompare(second.date) || first.order - second.order)
    .forEach(workout => {
      let day = byDate.get(workout.date)
      if (!day) {
        day = { date: workout.date, week: workout.week, kind: workout.kind, exercises: [] }
        byDate.set(workout.date, day)
      }
      day.exercises.push({ ...workout, name: names.get(workout.exercise_id) ?? 'Unknown exercise' })
    })
  return [...byDate.values()].slice(0, days)
}

import type { DateString } from '../dates/types.ts'
import type { ExerciseId, Workout } from '../records/types.ts'
import type { LoggedLine } from './types.ts'
import { workoutToLine } from './workoutToLine.ts'

/** Everything done on one day, by exercise. */
export type PastWorkout = {
  date: DateString,
  /** In the order they were started. */
  exercises: Array<{ exercise_id: ExerciseId, lines: LoggedLine[] }>
}

/**
 * The days with a workout, the newest first. Workouts with no date are left out.
 * @param workouts - Every logged workout, in any order.
 * @param today - This day and later ones are left out: today's workout isn't over.
 */
export const pastWorkouts = (workouts: readonly Workout[], today: DateString): PastWorkout[] => {
  const days = new Map<DateString, Map<ExerciseId, LoggedLine[]>>()
  for (const workout of workouts.toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    const { date, exercise_id: exerciseId } = workout
    if (!date || date >= today) continue
    const day = days.get(date) ?? new Map<ExerciseId, LoggedLine[]>()
    day.set(exerciseId, [...day.get(exerciseId) ?? [], workoutToLine(workout)])
    days.set(date, day)
  }
  return [...days]
    .map(([date, exercises]) => ({ date, exercises: [...exercises].map(([exercise_id, lines]) => ({ exercise_id, lines })) }))
    .toSorted((a, b) => b.date.localeCompare(a.date))
}

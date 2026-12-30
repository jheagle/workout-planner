import { addDays } from '../dates/addDays.ts'
import type { DateString } from '../dates/types.ts'
import { HISTORY_DAYS } from '../planner/contextExercise.ts'
import type { ExerciseId, Workout } from '../records/types.ts'
import { workoutWeight } from '../units/workoutWeight.ts'

/** Whether the log says what someone lifts now. If not, they're asked: a plan has nothing else to start its weights from. */
export const hasRecentLift = (exerciseId: ExerciseId, workouts: Workout[], today: DateString): boolean => {
  const from = addDays(today, -HISTORY_DAYS)
  return workouts.some(workout => workout.exercise_id === exerciseId && workout.date !== undefined &&
    workout.date >= from && workout.date <= today && Boolean(workout.reps && workoutWeight(workout)))
}

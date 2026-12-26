import type { Workout } from '../records/types.ts'
import { workoutWeight } from '../units/workoutWeight.ts'
import type { LoggedLine } from './types.ts'

/** What was done in a workouts record, without when it was or which exercise. */
export const workoutToLine = (workout: Workout): LoggedLine => ({
  ...(workout.sets === undefined ? {} : { sets: workout.sets }),
  ...(workout.reps === undefined ? {} : { reps: workout.reps }),
  ...(workout.seconds === undefined ? {} : { seconds: workout.seconds }),
  ...(workout.rir === undefined ? {} : { rir: workout.rir }),
  weight: workoutWeight(workout)
})

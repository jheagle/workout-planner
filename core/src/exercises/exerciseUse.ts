import type { ExerciseId, PlannedWorkout, Workout } from '../records/types.ts'

/**
 * Whether something needs this exercise, so that it can't be removed: that would leave lines with no name.
 * @param id - The exercise's _id.
 * @param workouts - Every logged workout.
 * @param planned - Every planned one.
 */
export const exerciseUse = (id: ExerciseId, workouts: readonly Workout[], planned: readonly PlannedWorkout[]): 'logged' | 'planned' | undefined => {
  if (workouts.some(({ exercise_id }) => exercise_id === id)) return 'logged'
  return planned.some(({ exercise_id }) => exercise_id === id) ? 'planned' : undefined
}

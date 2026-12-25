import { exerciseUse } from '../../../../core/src/exercises/exerciseUse'
import type { ExerciseId, PlannedWorkout, Workout } from '../../../../core/src/records/types'
import { userStore } from '../store/userStore'

/**
 * Remove an exercise the user added. One that's already gone is fine.
 * @param id - Its _id.
 * @throws When something is logged or planned with it, maybe in another tab just now, or it can't be stored.
 */
export const removeExercise = async (id: ExerciseId): Promise<void> => {
  await (await userStore()).save(now => {
    const use = exerciseUse(id, now.read('workouts') as Workout[], now.read('planned_workouts') as PlannedWorkout[])
    if (use) throw new Error(`Exercise ${id} is ${use}`)
    return now.read('exercises').some(({ _id }) => _id === id) ? [{ table: 'exercises', remove: id }] : []
  })
}

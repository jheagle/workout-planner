import type { Exercise, ExerciseId, MuscleByExercise } from '../../../../core/src/records/types'
import { userStore } from '../store/userStore'

/**
 * Change an exercise the user added.
 * @param id - Its _id.
 * @param name - Its name from now on, from readExerciseName. What's logged with it shows the new one too.
 * @param muscles - The muscles it works, from exerciseMuscles. None when they aren't known.
 * @throws When it isn't there any more, or can't be stored.
 */
export const updateExercise = async (id: ExerciseId, name: string, muscles: MuscleByExercise[]): Promise<void> => {
  await (await userStore()).save(now => {
    const saved = (now.read('exercises') as Exercise[]).find(({ _id }) => _id === id)
    if (!saved) throw new Error(`No exercise ${id}`)
    const put: Exercise = { ...saved, name, muscles }
    return [{ table: 'exercises', put }]
  })
}

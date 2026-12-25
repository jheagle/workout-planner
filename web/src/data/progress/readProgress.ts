import type { Activity } from '../../../../core/src/activities/types'
import type { DateString } from '../../../../core/src/dates/types'
import { progressData } from '../../../../core/src/progress/progressData'
import type { LoadKind, ProgressData } from '../../../../core/src/progress/types'
import type { BodyWeight, ExerciseId, MachineChange, Workout } from '../../../../core/src/records/types'
import { withOwnExercises } from '../exercises/withOwnExercises'
import { withOwnMuscles } from '../exercises/withOwnMuscles'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'

/**
 * What the progress charts show, worked out from the user's data on this device.
 * @throws When the exercises or the user's data can't be read.
 */
export const readProgress = async (): Promise<ProgressData> => {
  const [{ exercises, muscles, exerciseMuscle, loadKinds }, store] = await Promise.all([fetchSharedData(), userStore()])
  const machineChanges = new Map<ExerciseId, DateString[]>()
  for (const { exercise_id, date } of store.read('machine_changes') as MachineChange[]) {
    machineChanges.set(exercise_id, [...machineChanges.get(exercise_id) ?? [], date].sort())
  }
  return progressData({
    exercises: withOwnExercises(exercises, store),
    muscles,
    exerciseMuscle: withOwnMuscles(exerciseMuscle, store),
    workouts: store.read('workouts') as Workout[],
    bodyWeights: store.read('body_weights') as BodyWeight[],
    activities: store.read('activities') as Activity[],
    loadKinds: new Map(Object.entries(loadKinds) as Array<[ExerciseId, LoadKind]>),
    machineChanges
  })
}

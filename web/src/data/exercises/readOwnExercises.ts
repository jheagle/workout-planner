import { exerciseUse } from '../../../../core/src/exercises/exerciseUse'
import type { Exercise, MuscleId, PlannedWorkout, Workout } from '../../../../core/src/records/types'
import { rankedMuscles } from '../../../../core/src/rules/rankedMuscles'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'
import { withOwnExercises } from './withOwnExercises'

/** One the user added. With a use, it can't be removed. */
export type OwnExerciseInUse = { exercise: Exercise, use: ReturnType<typeof exerciseUse> }

export type OwnExercises = {
  /** The user's own, in name order. */
  own: OwnExerciseInUse[],
  /** Every exercise, for a name that's taken. */
  all: Exercise[],
  /** The muscles that sets are counted for, in name order. One with parts isn't there: its parts are. */
  muscles: Array<{ _id: MuscleId, name: string }>
}

/**
 * The exercises the user added, and what's needed to change them. One that has joined the shared list isn't there.
 * @throws When the exercises or the user's data can't be read.
 */
export const readOwnExercises = async (): Promise<OwnExercises> => {
  const [{ exercises, muscles }, store] = await Promise.all([fetchSharedData(), userStore()])
  const shared = new Set(exercises.map(({ _id }) => _id))
  const all = withOwnExercises(exercises, store)
  const [workouts, planned] = [store.read('workouts') as Workout[], store.read('planned_workouts') as PlannedWorkout[]]
  return {
    own: all
      .filter(({ _id }) => !shared.has(_id))
      .toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
      .map(exercise => ({ exercise, use: exerciseUse(exercise._id, workouts, planned) })),
    all,
    muscles: rankedMuscles(muscles).map(({ muscle, name }) => ({ _id: muscle._id, name })).toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
  }
}

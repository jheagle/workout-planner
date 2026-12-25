import type { Exercise, MuscleLink } from '../../../../core/src/records/types'
import type { StoreView } from '../store/types'

/**
 * The muscles each shared exercise works, and those the user picked for their own. For one that has since joined the
 * shared list, the shared ones count, once it has any.
 */
export const withOwnMuscles = (shared: readonly MuscleLink[], store: StoreView): MuscleLink[] => {
  const known = new Set(shared.map(({ exercise_id }) => exercise_id))
  return [...shared, ...(store.read('exercises') as Exercise[])
    .filter(({ _id }) => !known.has(_id))
    .flatMap(({ _id, muscles = [] }) => muscles.map(muscle => ({ exercise_id: _id, muscle_id: muscle._id, muscle_rank: muscle.rank })))]
}

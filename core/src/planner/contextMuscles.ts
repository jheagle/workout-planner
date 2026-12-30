import type { Muscle, MuscleId, MuscleLink } from '../records/types.ts'
import type { ContextMuscle } from './types.ts'

/**
 * The muscles an exercise works, by key and with full names (Pectorals: Upper chest), the biggest share first.
 * @param links - the exercise's own
 * @param musclesById
 */
export const contextMuscles = (links: MuscleLink[], musclesById: Map<MuscleId, Muscle>): ContextMuscle[] =>
  links
    .map(({ muscle_id, muscle_rank }) => {
      const muscle = musclesById.get(muscle_id)
      const parent = muscle?.parent_id && musclesById.get(muscle.parent_id)
      const name = muscle?.name ?? muscle_id
      const key = muscle?.key ?? muscle_id
      return { muscleId: key, groupId: parent ? parent.key : key, name: parent ? `${parent.name}: ${name}` : name, share: muscle_rank }
    })
    .sort((first, second) => second.share - first.share)

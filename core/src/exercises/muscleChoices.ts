import type { Muscle, MuscleId } from '../records/types.ts'

/** A muscle to choose, and the ones that count as it: itself and its parts. */
export type MuscleChoice = { _id: MuscleId, name: string, muscles: MuscleId[] }

/**
 * The muscles to choose from, in name order. Each part has the whole muscle's name first, so it comes right after it:
 * "Deltoids", then "Deltoids: Front deltoid".
 * @param muscles - Every muscle.
 */
export const muscleChoices = (muscles: readonly Muscle[]): MuscleChoice[] => muscles
  .map(({ _id, name, parent_id }) => {
    const whole = muscles.find(muscle => muscle._id === parent_id)
    return {
      _id,
      name: whole ? `${whole.name}: ${name}` : name,
      muscles: [_id, ...muscles.filter(muscle => muscle.parent_id === _id).map(part => part._id)]
    }
  })
  .toSorted((a, b) => a.name.localeCompare(b.name, 'en'))

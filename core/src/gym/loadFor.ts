import type { ExerciseId } from '../records/types.ts'
import { isLoaded } from './isLoaded.ts'
import type { EquipmentKey, GymProfile, Load } from './types.ts'

/**
 * What takes the weight in an exercise, and the weights it makes: its own machine when the profile has one, otherwise
 * the first of its equipment that takes a weight. Null for a bodyweight exercise.
 * @param profile
 * @param exerciseId
 * @param equipment - what the exercise needs
 */
export const loadFor = (profile: Pick<GymProfile, 'equipment' | 'machines'>, exerciseId: ExerciseId, equipment: EquipmentKey[]): { equipmentId: EquipmentKey, load: Load } | null => {
  const machine = profile.machines?.[exerciseId]
  if (machine) {
    const { equipment: equipmentId, ...load } = machine
    return { equipmentId, load }
  }
  for (const equipmentId of equipment) {
    const load = profile.equipment[equipmentId]
    if (isLoaded(load)) return { equipmentId, load }
  }
  return null
}

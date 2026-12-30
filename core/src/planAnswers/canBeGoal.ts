import { isAssisted } from '../gym/isAssisted.ts'
import { isLoaded } from '../gym/isLoaded.ts'
import type { EquipmentKey } from '../gym/types.ts'
import { usualEquipment } from './usualEquipment.ts'

/**
 * Whether an exercise can be a goal for now: it adds weight. Goals in reps are WP-23.
 * @param needs - the equipment it's done with
 */
export const canBeGoal = (needs: EquipmentKey[]): boolean => {
  // The unit makes no difference to what takes a weight
  const equipment = needs.map(key => usualEquipment(key, 'kg'))
  return equipment.some(isLoaded) && !equipment.some(isAssisted)
}

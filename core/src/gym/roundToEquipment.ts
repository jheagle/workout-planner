import { convertWeight } from '../units/convertWeight.ts'
import { STEP_ROOM } from './stepRoom.ts'
import type { LoadSteps, SetWeight } from './types.ts'

/**
 * The nearest weight the equipment can make, in its own unit. Below its lightest it's the lightest, above its heaviest the
 * heaviest.
 * @param weight - in any unit
 * @param equipment
 */
export const roundToEquipment = (weight: SetWeight, equipment: LoadSteps): SetWeight => {
  const { unit, min, step, max } = equipment
  const steps = Math.round((convertWeight(weight.amount, weight.unit, unit) - min) / step)
  let rounded = min + Math.max(0, steps) * step
  if (max !== undefined && rounded > max) {
    rounded = min + Math.floor((max - min) / step + STEP_ROOM) * step
  }
  return { amount: Math.round(rounded * 1000) / 1000, unit }
}

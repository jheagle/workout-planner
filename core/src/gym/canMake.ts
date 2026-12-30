import { STEP_ROOM } from './stepRoom.ts'
import type { LoadSteps, SetWeight } from './types.ts'

/** Whether the equipment can make exactly this weight, in its own unit. */
export const canMake = (weight: SetWeight, equipment: LoadSteps): boolean => {
  const { unit, min, step, max } = equipment
  if (weight.unit !== unit) return false
  if (weight.amount < min - STEP_ROOM) return false
  if (max !== undefined && weight.amount > max + STEP_ROOM) return false
  const steps = (weight.amount - min) / step
  return Math.abs(steps - Math.round(steps)) < STEP_ROOM
}

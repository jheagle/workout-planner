import type { SetWeight } from '../../../core/src/gym/types'
import { isWholeIn } from '../../../core/src/planner/checks/isWholeIn'
import { LIMITS } from '../../../core/src/planner/checks/limits'
import type { WeightUnit } from '../../../core/src/units/types'
import { readNumber } from '../../../core/src/utilities/readNumber'

/** A weight and reps as they're typed. */
export type SetFields = { weight: string, unit: WeightUnit, reps: string }

/** The weight and reps someone typed, or null when either can't be planned with. */
export const readSet = ({ weight, unit, reps }: SetFields): { weight: SetWeight, reps: number } | null => {
  const [amount, count] = [readNumber(weight), readNumber(reps)]
  return amount && count && isWholeIn(count, 1, LIMITS.maxGoalReps) ? { weight: { amount, unit }, reps: count } : null
}

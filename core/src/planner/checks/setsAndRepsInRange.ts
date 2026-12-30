import { isWholeIn } from './isWholeIn.ts'
import { LIMITS } from './limits.ts'
import type { PlanRule } from './types.ts'

/** Sets and reps are whole numbers in range. The profile can narrow the sets (setsPerExercise). */
export const setsAndRepsInRange: PlanRule = ({ items }, { profile }) => {
  const { min, max } = profile.setsPerExercise ?? { min: LIMITS.minSets, max: LIMITS.maxSets }
  const { minReps, maxReps } = LIMITS
  return items.flatMap(({ path, item }) => [
    ...(isWholeIn(item.sets, min, max) ? [] : [{ path: `${path}.sets`, message: `must be a whole number from ${String(min)} to ${String(max)}` }]),
    ...(isWholeIn(item.reps, minReps, maxReps) ? [] : [{ path: `${path}.reps`, message: `must be a whole number from ${String(minReps)} to ${String(maxReps)}` }])
  ])
}

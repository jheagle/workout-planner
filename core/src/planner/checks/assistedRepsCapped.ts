import { isAssisted } from '../../gym/isAssisted.ts'
import { LIMITS } from './limits.ts'
import type { PlanRule } from './types.ts'

/**
 * Assisted work has a rep ceiling: past it, the way on is less counterweight, not more reps. Without one a plan can sit at
 * the least help and climb to 2 x 22 (the first real run did, on assisted dips), which builds endurance, not the strength to
 * do the exercise without help.
 */
export const assistedRepsCapped: PlanRule = ({ items }) => items
  .filter(({ item, exercise }) => isAssisted(exercise.load) && Number.isInteger(item.reps) && item.reps > LIMITS.maxAssistedReps)
  .map(({ path, item, exercise }) => ({
    path: `${path}.reps`,
    message: `${String(item.reps)} reps of ${exercise.name} is past the ${String(LIMITS.maxAssistedReps)}-rep ceiling for assisted work; ` +
      'take a step of counterweight away instead of adding reps'
  }))

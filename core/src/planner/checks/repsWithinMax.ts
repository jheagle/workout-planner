import { LIMITS } from './limits.ts'
import type { PlanRule } from './types.ts'

/**
 * A bodyweight exercise with a known rep max is planned at what the person can do: one set at most the max, and with 2 or
 * more sets at most 85% of it (rounded down), since every set has the same reps and the later ones come tired. A max of 12
 * pull-ups allows 1 x 12 or 2 x 10, not 2 x 12. Past it, the way on is assisted reps (a counterweight machine).
 */
export const repsWithinMax: PlanRule = ({ items }, { profile }) => items.flatMap(({ path, item: { sets, reps, weight }, exercise }) => {
  const max = profile.repMaxes?.[exercise.id]
  // Sets and reps that aren't whole are setsAndRepsInRange's
  if (!max || weight || !Number.isInteger(sets) || !Number.isInteger(reps)) return []
  const cap = sets > 1 ? Math.floor(max * LIMITS.multiSetRepShare) : max
  if (reps <= cap) return []
  return [{
    path: `${path}.reps`,
    message: sets > 1
      ? `${String(sets)} x ${String(reps)} ${exercise.name} is more than the person can do (max ${String(max)} in one set); at most ${String(cap)} a set with ${String(sets)} sets`
      : `${String(reps)} ${exercise.name} is more than the person's max of ${String(max)}`
  }]
})

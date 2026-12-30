import { formatAmount } from '../../units/formatAmount.ts'
import { EPSILON } from './epsilon.ts'
import { LIMITS } from './limits.ts'
import { muscleName } from './muscleName.ts'
import type { PlanError, PlanRule } from './types.ts'
import { weekIndexOf } from './weekIndexOf.ts'
import { weightedSets } from './weightedSets.ts'

/** No muscle gets more than the limit of weighted sets in a week. */
export const weeklySetsPerMuscle: PlanRule = ({ items }, context) => {
  const errors: PlanError[] = []
  for (const [muscleId, byDay] of weightedSets(items, 'muscleId')) {
    for (let week = 0; week < context.goal.weeks; week++) {
      const total = [...byDay].reduce((sum, [day, sets]) => weekIndexOf(day) === week ? sum + sets : sum, 0)
      if (total <= LIMITS.maxWeeklySets + EPSILON) continue
      errors.push({
        path: `weeks[${String(week)}]`,
        message: `${muscleName(context, muscleId)} gets ${formatAmount(total)} weighted sets; at most ${String(LIMITS.maxWeeklySets)} a week`
      })
    }
  }
  return errors
}

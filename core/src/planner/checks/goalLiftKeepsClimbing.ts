import { EPSILON } from './epsilon.ts'
import { LIMITS } from './limits.ts'
import { type TopWeight, topWeights } from './topWeights.ts'
import type { PlanRule } from './types.ts'
import { weightText } from './weightText.ts'

const isSameWeight = ({ weight: first }: TopWeight, { weight: second }: TopWeight): boolean =>
  first.unit === second.unit && Math.abs(first.amount - second.amount) < EPSILON

/**
 * The goal lift's top weight stays the same for only so many build weeks in a row (LIMITS), so a plan can't reach the goal
 * early and then sit there. Any other week breaks the run.
 */
export const goalLiftKeepsClimbing: PlanRule = ({ weeks, items }, { goal, schedule }) => {
  if (weeks.length !== schedule.length) return [] // weeksMatchGoal reports it
  const byWeek = topWeights(items).get(goal.exerciseId)
  const runs: TopWeight[][] = [[]]
  schedule.forEach(({ kind }, weekIndex) => {
    const top = kind === 'build' ? byWeek?.get(weekIndex) : undefined
    const last = runs.at(-1)?.at(-1)
    if (!top) runs.push([])
    else if (last && isSameWeight(last, top)) runs.at(-1)?.push(top)
    else runs.push([top])
  })
  return runs.flatMap(run => {
    const last = run.at(-1)
    if (!last || run.length <= LIMITS.maxBuildWeeksAtTop) return []
    return [{
      path: `${last.path}.weight`,
      message: `${weightText(last.weight)} is the top weight of the goal lift for ${String(run.length)} build weeks in a row ` +
        `(weeks ${run.map(({ weekIndex }) => weekIndex + 1).join(', ')}); at most ${String(LIMITS.maxBuildWeeksAtTop)}, so spread the climb over the weeks`
    }]
  })
}

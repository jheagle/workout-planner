import { isAssisted } from '../../gym/isAssisted.ts'
import { EPSILON } from './epsilon.ts'
import { harderBy } from './harderBy.ts'
import { LIMITS } from './limits.ts'
import { type TopWeight, topWeights } from './topWeights.ts'
import type { PlacedExercise, PlanError, PlanRule } from './types.ts'
import { weightText } from './weightText.ts'

const setsIn = (items: PlacedExercise[], weekIndex: number): number =>
  items.reduce((sum, entry) => entry.weekIndex === weekIndex && Number.isInteger(entry.item.sets) ? sum + entry.item.sets : sum, 0)

/** What's wrong when a lift is harder in a lighter week than in the build week before it. */
const harderError = (lighter: TopWeight, build: TopWeight): PlanError[] => {
  const { path, exercise, load, weight } = lighter
  if (weight.unit !== build.weight.unit || harderBy(load, weight.amount, build.weight.amount) <= EPSILON) return []
  const [harder, easier] = isAssisted(load) ? ['harder (less counterweight)', 'above'] : ['heavier', 'below']
  return [{
    path: `${path}.weight`,
    message: `${exercise.name} is ${harder} than in week ${String(build.weekIndex + 1)} (${weightText(build.weight)}); a lighter week keeps it there or ${easier}`
  }]
}

/**
 * A lighter week and the taper have at most a share of the sets of the build week before them (LIMITS), and in a lighter week
 * no lift is harder than in that build week. The taper's weights follow the usual climb.
 */
export const lighterWeeksAreLighter: PlanRule = ({ weeks, items }, { schedule }) => {
  if (weeks.length !== schedule.length) return [] // weeksMatchGoal reports it
  const tops = [...topWeights(items).values()]
  return schedule.flatMap(({ kind }, weekIndex) => {
    if (kind !== 'lighter' && kind !== 'taper') return []
    const build = schedule.slice(0, weekIndex).findLastIndex(week => week.kind === 'build')
    if (build < 0) return []
    const errors: PlanError[] = []
    const share = kind === 'lighter' ? LIMITS.lighterSetsShare : LIMITS.taperSetsShare
    const buildSets = setsIn(items, build)
    const sets = setsIn(items, weekIndex)
    const most = Math.floor(buildSets * share + EPSILON)
    if (sets > most) {
      errors.push({
        path: `weeks[${String(weekIndex)}]`,
        message: `week ${String(weekIndex + 1)} is a ${kind} week: at most ${String(most)} sets ` +
          `(${String(Math.round(share * 100))}% of week ${String(build + 1)}'s ${String(buildSets)}); it has ${String(sets)}`
      })
    }
    if (kind === 'taper') return errors
    return errors.concat(tops.flatMap(byWeek => {
      const lighterTop = byWeek.get(weekIndex)
      const buildTop = byWeek.get(build)
      return lighterTop && buildTop ? harderError(lighterTop, buildTop) : []
    }))
  })
}

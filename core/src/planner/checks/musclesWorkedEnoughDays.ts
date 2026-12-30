import { EPSILON } from './epsilon.ts'
import { groupName } from './groupName.ts'
import { LIMITS } from './limits.ts'
import type { PlanRule } from './types.ts'
import { weekIndexOf } from './weekIndexOf.ts'
import { weightedSets } from './weightedSets.ts'

/**
 * When the profile asks for it, every muscle group the gym has exercises for is worked on that many days of each week. Not in
 * the test week: that one is for the test.
 */
export const musclesWorkedEnoughDays: PlanRule = ({ weeks, items }, context) => {
  const { profile: { minDaysPerMuscle: days }, schedule, exercises } = context
  if (!days || weeks.length !== schedule.length) return [] // weeksMatchGoal reports the length
  const groups = [...new Set(exercises.flatMap(({ muscles }) => muscles.map(({ groupId }) => groupId)))].sort()
  const byGroup = weightedSets(items, 'groupId')
  return schedule.flatMap(({ kind }, weekIndex) => kind === 'test' ? [] : groups.flatMap(groupId => {
    const worked = [...byGroup.get(groupId) ?? []]
      .filter(([day, sets]) => weekIndexOf(day) === weekIndex && sets >= LIMITS.workedDaySets - EPSILON).length
    if (worked >= days) return []
    return [{
      path: `weeks[${String(weekIndex)}]`,
      message: `${groupName(context, groupId)} is worked on ${String(worked)} day${worked === 1 ? '' : 's'}; ` +
        `every muscle group needs ${String(LIMITS.workedDaySets)}+ weighted set on ${String(days)} days a week`
    }]
  }))
}

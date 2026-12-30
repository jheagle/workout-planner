import { formatAmount } from '../../units/formatAmount.ts'
import { ACTIVITY_MUSCLE_GROUPS } from '../activityMuscles.ts'
import { dayNumberOf } from './dayNumberOf.ts'
import { dayOfWeekOf } from './dayOfWeekOf.ts'
import { firstWeekday } from './firstWeekday.ts'
import { groupName } from './groupName.ts'
import { LIMITS } from './limits.ts'
import type { PlanRule } from './types.ts'
import { weekdayName } from './weekdayName.ts'
import { weekIndexOf } from './weekIndexOf.ts'
import { weightedSets } from './weightedSets.ts'

/** Other training (a run on Wednesday) starts rested: its muscle groups aren't worked hard that day or the day before. */
export const otherTrainingRested: PlanRule = ({ weeks, items }, context) => {
  const first = firstWeekday(context)
  const byGroup = weightedSets(items, 'groupId')
  /** What's wrong with one day before, or of, an activity. */
  const errorsOn = (day: number, groupId: string, when: string) => {
    const sets = byGroup.get(groupId)?.get(day) ?? 0
    if (sets < LIMITS.hardDaySets) return []
    return [{
      path: `weeks[${String(weekIndexOf(day))}]`,
      message: `${groupName(context, groupId)} is worked hard on ${weekdayName(dayOfWeekOf(day, first))} (${formatAmount(sets)} weighted sets), ` +
        `${when}; keep it under ${String(LIMITS.hardDaySets)} then`
    }]
  }
  return weeks.flatMap((_, weekIndex) => (context.profile.otherTraining ?? []).flatMap(({ dayOfWeek, activity }) => {
    const day = dayNumberOf(weekIndex, dayOfWeek, first)
    const event = `the ${weekdayName(dayOfWeek)} ${activity}`
    return (ACTIVITY_MUSCLE_GROUPS[activity] ?? []).flatMap(groupId => [
      ...errorsOn(day - 1, groupId, `the day before ${event}`),
      ...errorsOn(day, groupId, `the same day ${event}`)
    ])
  }))
}

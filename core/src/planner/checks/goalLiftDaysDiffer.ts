import type { PlanRule, ProposedExercise } from './types.ts'

/** 3x5@165lbs, or 3x5@- without a weight. */
const setsText = ({ sets, reps, weight }: ProposedExercise): string =>
  `${String(sets)}x${String(reps)}@${weight ? `${String(weight.amount)}${weight.unit}` : '-'}`

/**
 * When a build week has the goal lift on more than one day, the days aren't copies: at least one has another weight, sets or
 * reps (a heavier day and a lighter one).
 */
export const goalLiftDaysDiffer: PlanRule = ({ weeks, items }, { goal, schedule }) => {
  if (weeks.length !== schedule.length) return [] // weeksMatchGoal reports it
  return schedule.flatMap(({ kind }, weekIndex) => {
    if (kind !== 'build') return []
    const byDay = new Map<number, string[]>()
    for (const { dayNumber, item, exercise, ...entry } of items) {
      if (entry.weekIndex === weekIndex && exercise.id === goal.exerciseId) byDay.set(dayNumber, [...byDay.get(dayNumber) ?? [], setsText(item)])
    }
    const [first, ...others] = [...byDay.values()].map(texts => texts.sort().join(' '))
    if (!first || !others.length || others.some(text => text !== first)) return []
    return [{
      path: `weeks[${String(weekIndex)}]`,
      message: `the goal lift is the same on every day of week ${String(weekIndex + 1)} (${first}); ` +
        'make the days differ, e.g. one heavier and one lighter or with more reps'
    }]
  })
}

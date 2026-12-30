import type { SetWeight } from '../../gym/types.ts'
import { roundToEquipment } from '../../gym/roundToEquipment.ts'
import { EPSILON } from './epsilon.ts'
import type { PlanRule } from './types.ts'
import { weightLoad } from './weightLoad.ts'
import { weightText } from './weightText.ts'

/** The last week tests the goal: its lift for its reps or more, at its weight (as near as the equipment gets) or more. */
export const lastWeekTestsGoal: PlanRule = ({ weeks, items }, { goal, exercises }) => {
  const exercise = exercises.find(({ id }) => id === goal.exerciseId)
  // weeksMatchGoal reports a plan of the wrong length, and checkGoal an exercise that isn't there
  if (weeks.length !== goal.weeks || !exercise) return []
  const load = weightLoad(exercise)
  const target = load && roundToEquipment(goal.weight, load)
  const isHeavyEnough = (weight: SetWeight | null): boolean => !target || (weight?.unit === target.unit && weight.amount >= target.amount - EPSILON)
  const lastWeek = weeks.length - 1
  if (items.some(({ weekIndex, item, exercise: { id } }) => weekIndex === lastWeek && id === goal.exerciseId && item.reps >= goal.reps && isHeavyEnough(item.weight))) return []
  return [{
    path: `weeks[${String(lastWeek)}]`,
    message: `the last week must test the goal: ${exercise.name} for ${String(goal.reps)} reps${target ? ` at ${weightText(target)} or more` : ''}`
  }]
}

import { exerciseName } from './exerciseName.ts'
import type { PlanRule } from './types.ts'

/** Every exercise on the profile's mustInclude is in every week. */
export const mustIncludesEveryWeek: PlanRule = ({ weeks, items }, context) => weeks.flatMap((_, weekIndex) => {
  const inWeek = new Set(items.filter(entry => entry.weekIndex === weekIndex).map(({ exercise }) => exercise.id))
  return (context.profile.mustInclude ?? [])
    .filter(id => !inWeek.has(id))
    .map(id => ({ path: `weeks[${String(weekIndex)}].days`, message: `must include ${exerciseName(context, id)} every week` }))
})

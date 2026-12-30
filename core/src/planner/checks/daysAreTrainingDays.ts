import { isWholeIn } from './isWholeIn.ts'
import type { PlanRule } from './types.ts'
import { weekdayName } from './weekdayName.ts'

/** When the profile names its training days, every day is one of them. */
export const daysAreTrainingDays: PlanRule = ({ days }, { profile: { trainingDays } }) => {
  if (!trainingDays) return []
  const allowed = trainingDays.map(weekdayName).join(' and ')
  return days
    .filter(({ day: { dayOfWeek } }) => isWholeIn(dayOfWeek, 1, 7) && !trainingDays.includes(dayOfWeek))
    .map(({ path, day }) => ({ path: `${path}.dayOfWeek`, message: `${weekdayName(day.dayOfWeek)} isn't a training day; train on ${allowed}` }))
}

import { isWholeIn } from './isWholeIn.ts'
import type { PlanRule } from './types.ts'

/** Each day is a weekday from 1 (Monday) to 7 (Sunday), once a week. */
export const weekdaysAreValid: PlanRule = ({ days }) => {
  const seen = new Set<number>()
  return days.flatMap(({ path, dayNumber, day }) => {
    if (!isWholeIn(day.dayOfWeek, 1, 7)) return [{ path: `${path}.dayOfWeek`, message: 'must be 1 (Monday) to 7 (Sunday)' }]
    if (seen.has(dayNumber)) return [{ path: `${path}.dayOfWeek`, message: `day ${String(day.dayOfWeek)} is already in this week` }]
    seen.add(dayNumber)
    return []
  })
}

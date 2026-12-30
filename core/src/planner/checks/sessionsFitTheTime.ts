import { formatAmount } from '../../units/formatAmount.ts'
import { LIMITS } from './limits.ts'
import type { PlanRule } from './types.ts'

/** A day's sets fit in the session: a warm-up, then each set with its rest. */
export const sessionsFitTheTime: PlanRule = ({ days }, { profile }) => days.flatMap(({ path, day }) => {
  // Sets that aren't whole are setsAndRepsInRange's
  const sets = day.exercises.reduce((total, item) => total + (Number.isInteger(item.sets) ? item.sets : 0), 0)
  const minutes = LIMITS.warmUpMinutes + sets * LIMITS.minutesPerSet
  if (minutes <= profile.sessionMinutes) return []
  return [{ path: `${path}.exercises`, message: `${String(sets)} sets take about ${formatAmount(minutes)} minutes; the session is ${String(profile.sessionMinutes)}` }]
})

import { addDays } from '../dates/addDays.ts'
import { localDate } from '../dates/localDate.ts'
import type { DateString } from '../dates/types.ts'
import type { GymProfile } from '../gym/types.ts'
import type { DayKind } from '../records/types.ts'
import { phaseOn } from './phaseOn.ts'
import { planStart } from './planStart.ts'
import type { ScheduleWeek } from './types.ts'

export const DEFAULT_DELOAD_EVERY = 4

type Options = {
  weeks: number,
  profile: Pick<GymProfile, 'deloadEvery' | 'phases'>,
  today: Date,
  /** Without it, the plan starts on the next Monday (planStart). */
  startDate?: DateString | undefined
}

/**
 * What kind of week it is. The last one tests the goal, and the one before is a taper: fewer sets, and weights may still
 * climb a little. Every deloadEvery-th week is lighter, but none of the last three: the taper is light already, and two
 * light weeks in a row lose ground.
 */
const kindOf = (week: number, weeks: number, deloadEvery: number | null): DayKind => {
  if (week === weeks) return 'test'
  if (week === weeks - 1) return 'taper'
  const isLighter = deloadEvery !== null && Number.isInteger(deloadEvery) && deloadEvery >= 2 && week % deloadEvery === 0 && week <= weeks - 3
  return isLighter ? 'lighter' : 'build'
}

/** The weeks of a plan: when each starts, its phase and its kind. A model fills them in, and the checks hold it to this. */
export const buildSchedule = ({ weeks, profile, today, startDate }: Options): ScheduleWeek[] => {
  const deloadEvery = profile.deloadEvery === undefined ? DEFAULT_DELOAD_EVERY : profile.deloadEvery
  const first = localDate(planStart(today, startDate))
  // A goal can come without a valid length: that's no weeks, and the checks say what's wrong with it
  return Array.from({ length: Number.isInteger(weeks) && weeks > 0 ? weeks : 0 }, (_, index) => {
    const monday = addDays(first, index * 7)
    return { week: index + 1, startDate: monday, phase: phaseOn(profile.phases, monday), kind: kindOf(index + 1, weeks, deloadEvery) }
  })
}

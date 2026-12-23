import type { NewActivity } from '../activities/types.ts'
import type { DateString } from '../dates/types.ts'
import type { Workout } from '../records/types.ts'
import type { ActiveDays } from './types.ts'

/** A walk to the shop doesn't make a training day. */
export const SHORTEST_ACTIVITY_SECONDS = 10 * 60

const days = (dates: Array<DateString | undefined>): DateString[] => [...new Set(dates.filter(date => date !== undefined))].toSorted()

/**
 * The days with training: lifting, and other activity of at least SHORTEST_ACTIVITY_SECONDS. A day can be in both.
 * @param workouts - every logged workout; ones with no date are left out
 * @param activities - runs, swims, rides and the like
 */
export const activeDays = (workouts: Workout[], activities: NewActivity[]): ActiveDays => ({
  lifting: days(workouts.map(({ date }) => date)),
  other: days(activities.filter(({ seconds, total_seconds: total }) => (total ?? seconds) >= SHORTEST_ACTIVITY_SECONDS).map(({ date }) => date))
})

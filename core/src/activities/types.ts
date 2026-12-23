import type { DateString } from '../dates/types.ts'
import type { UUID } from '../records/types.ts'

export type ActivityType =
  | 'run' | 'ride' | 'walk' | 'swim' | 'row' | 'cardio' | 'skate' | 'box' | 'martial_arts' | 'climb' | 'badminton'
  | 'stairs' | 'snowboard' | 'snowshoe' | 'kayak' | 'skateboard' | 'other'

export type ActivitySetting = 'treadmill' | 'track' | 'pool' | 'open_water' | 'indoor'

/**
 * One outing that isn't lifting: a run, a swim, a ride. The database is public, so no coordinates, place, name, start
 * time or link to the original belong here (WP-81).
 */
export type Activity = {
  _id: UUID,
  date: DateString,
  type: ActivityType,
  setting?: ActivitySetting,
  meters?: number,
  /** The time spent moving; the total time when that wasn't measured */
  seconds: number,
  /** With the rests: a pool swim is often more rest than swimming */
  total_seconds?: number,
  climb_meters?: number,
  average_heart_rate?: number,
  max_heart_rate?: number,
  calories?: number,
  /** Garmin's measure of how hard it was on the body */
  training_load?: number,
  pool_meters?: number,
  lengths?: number,
  source?: string
}

/** An activity that isn't stored yet. */
export type NewActivity = Omit<Activity, '_id'>

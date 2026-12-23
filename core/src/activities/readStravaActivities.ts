import type { DateString } from '../dates/types.ts'
import { measured } from './measured.ts'
import type { ActivityType, NewActivity } from './types.ts'

/** A line of Strava's activities.csv, by column. Of the columns it has twice, the second is the one in meters. */
export type StravaActivity = Partial<Record<string, string>>

const TYPES: Record<string, ActivityType> = {
  Run: 'run',
  Ride: 'ride',
  Walk: 'walk',
  Swim: 'swim',
  Rowing: 'row',
  Skateboard: 'skateboard'
}
const SHORTEST_SECONDS = 60 // less is a false start

/** The day it was in a timezone. Canada's English writes dates as YYYY-MM-DD. */
const dayIn = (time: Date, timeZone: string): DateString => new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(time) as DateString

/**
 * The runs, rides, walks, swims and rows in a Strava export (activities.csv), oldest first, up to a day. Garmin's
 * activities are in Strava too, so this is for the time before the Garmin. Strava's "Workout" can be anything from
 * lifting to mowing the lawn, so those are left out, like weight training.
 * @param activities - the file's lines
 * @param before - only activities from before this day
 * @param timeZone - where the person was: Strava gives the times in UTC
 */
export const readStravaActivities = (activities: StravaActivity[], before: DateString, timeZone: string): NewActivity[] => activities
  .flatMap((activity): NewActivity[] => {
    const type = TYPES[activity['Activity Type'] ?? '']
    const time = new Date(`${activity['Activity Date'] ?? ''} UTC`)
    const number = (column: string): number => Number(activity[column] ?? '')
    const totalSeconds = Math.round(number('Elapsed Time'))
    if (!type || Number.isNaN(time.getTime()) || !(totalSeconds >= SHORTEST_SECONDS)) return []
    const date = dayIn(time, timeZone)
    if (date >= before) return []
    return [{
      date,
      type,
      ...measured('meters', number('Distance')),
      seconds: Math.round(number('Moving Time')) || totalSeconds,
      total_seconds: totalSeconds,
      ...measured('climb_meters', number('Elevation Gain')),
      ...measured('average_heart_rate', number('Average Heart Rate')),
      ...measured('max_heart_rate', number('Max Heart Rate')),
      ...measured('calories', number('Calories')),
      source: 'strava'
    }]
  })
  .toSorted((a, b) => a.date.localeCompare(b.date))

import type { DateString } from '../dates/types.ts'
import type { Activity, ActivitySetting, ActivityType, NewActivity } from './types.ts'

/** The fields read from an activity in a Garmin export's summaries; it has many more. */
export type GarminActivity = {
  activityType: string,
  startTimeLocal?: number,
  distance?: number | null,
  duration?: number | null,
  movingDuration?: number | null,
  elevationGain?: number | null,
  avgHr?: number | null,
  maxHr?: number | null,
  calories?: number | null,
  activityTrainingLoad?: number | null,
  poolLength?: number | null,
  activeLengths?: number | null
}

const TYPES: Record<string, [ActivityType, ActivitySetting?]> = {
  running: ['run'],
  treadmill_running: ['run', 'treadmill'],
  track_running: ['run', 'track'],
  cycling: ['ride'],
  indoor_cycling: ['ride', 'indoor'],
  walking: ['walk'],
  lap_swimming: ['swim', 'pool'],
  open_water_swimming: ['swim', 'open_water'],
  indoor_rowing: ['row', 'indoor'],
  indoor_cardio: ['cardio', 'indoor'],
  skating_ws: ['skate'],
  boxing: ['box'],
  mixed_martial_arts: ['martial_arts'],
  indoor_climbing: ['climb', 'indoor'],
  badminton: ['badminton'],
  stair_climbing: ['stairs'],
  resort_snowboarding: ['snowboard'],
  snow_shoe_ws: ['snowshoe'],
  kayaking_v2: ['kayak']
}

/** Lifting is in workouts. A triathlon is stored as its swim, ride and run, not as a whole or its changes in between. */
const LEFT_OUT = ['strength_training', 'multi_sport', 'transition_v2']
const SHORTEST_SECONDS = 60 // less is a false start
const KILOJOULES_PER_CALORIE = 4.184

/** A field with its value in our unit, or nothing: Garmin gives 0 for what it didn't measure. */
const field = <Name extends keyof Activity>(name: Name, value: number | null | undefined, unit = 1): Partial<Record<Name, number>> => {
  const amount = Math.round((value ?? 0) / unit)
  return amount > 0 ? { [name]: amount } as Partial<Record<Name, number>> : {}
}

/**
 * The runs, swims, rides and other activities in a Garmin Connect export's summaries
 * (DI_CONNECT/DI-Connect-Fitness/*summarizedActivities.json, `summarizedActivitiesExport`), oldest first. Garmin
 * stores lengths in centimetres, times in milliseconds and energy in kilojoules.
 * @param activities - the export's activities
 */
export const readGarminActivities = (activities: GarminActivity[]): NewActivity[] => activities
  .flatMap((activity): NewActivity[] => {
    const { activityType, startTimeLocal, duration, movingDuration } = activity
    const totalSeconds = Math.round((duration ?? 0) / 1000)
    if (LEFT_OUT.includes(activityType) || !startTimeLocal || totalSeconds < SHORTEST_SECONDS) return []
    const [type, setting] = TYPES[activityType] ?? ['other']
    return [{
      // startTimeLocal is the local clock written as if it were UTC, so UTC gives the local day
      date: new Date(startTimeLocal).toISOString().slice(0, 10) as DateString,
      type,
      ...(setting ? { setting } : {}),
      ...field('meters', activity.distance, 100),
      seconds: Math.round((movingDuration ?? 0) / 1000) || totalSeconds,
      total_seconds: totalSeconds,
      ...field('climb_meters', activity.elevationGain, 100),
      ...field('average_heart_rate', activity.avgHr),
      ...field('max_heart_rate', activity.maxHr),
      ...field('calories', activity.calories, KILOJOULES_PER_CALORIE),
      ...field('training_load', activity.activityTrainingLoad),
      ...field('pool_meters', activity.poolLength, 100),
      ...field('lengths', activity.activeLengths),
      source: 'garmin'
    }]
  })
  .toSorted((a, b) => a.date.localeCompare(b.date))

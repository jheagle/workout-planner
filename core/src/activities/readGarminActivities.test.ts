import { describe, expect, test } from 'vitest'
import type { GarminActivity } from './readGarminActivities.ts'
import { readGarminActivities } from './readGarminActivities.ts'

/** A made-up run on 2026-01-05 at 21:30 local time. */
const run = (changes: Partial<GarminActivity> = {}): GarminActivity => ({
  activityType: 'running',
  startTimeLocal: Date.UTC(2026, 0, 5, 21, 30),
  distance: 500012.5,
  duration: 1815400,
  movingDuration: 1800200,
  elevationGain: 3846.9,
  avgHr: 148,
  maxHr: 166,
  calories: 1673.6,
  activityTrainingLoad: 135.68,
  ...changes
})

describe('readGarminActivities', () => {
  test('gives a run in meters, seconds and calories, on its local day', () => {
    expect(readGarminActivities([run()])).toEqual([{
      date: '2026-01-05',
      type: 'run',
      meters: 5000,
      seconds: 1800,
      total_seconds: 1815,
      climb_meters: 38,
      average_heart_rate: 148,
      max_heart_rate: 166,
      calories: 400,
      training_load: 136,
      source: 'garmin'
    }])
  })

  test('keeps the pool and its lengths for a swim', () => {
    const [swim] = readGarminActivities([run({ activityType: 'lap_swimming', distance: 70000, poolLength: 2500, activeLengths: 28 })])
    expect(swim).toMatchObject({ type: 'swim', setting: 'pool', meters: 700, pool_meters: 25, lengths: 28 })
  })

  test('leaves out what was not measured, and uses the total time when there is no moving time', () => {
    const cardio: GarminActivity = { activityType: 'indoor_cardio', startTimeLocal: Date.UTC(2026, 0, 5), distance: 0, duration: 600000, movingDuration: null, avgHr: null }
    expect(readGarminActivities([cardio])).toEqual([{ date: '2026-01-05', type: 'cardio', setting: 'indoor', seconds: 600, total_seconds: 600, source: 'garmin' }])
  })

  test('never passes on where, when or which activity it was', () => {
    const withMore = { ...run(), activityId: 12345678901, name: 'Sometown Running', locationName: 'Sometown', startLatitude: 1.5, startLongitude: 2.5, startTimeGmt: 1 }
    expect(readGarminActivities([withMore])).toEqual(readGarminActivities([run()]))
  })

  test('takes the parts of a triathlon, not the whole or the changes in between', () => {
    const types = ['multi_sport', 'open_water_swimming', 'transition_v2', 'cycling', 'transition_v2', 'running']
    expect(readGarminActivities(types.map(activityType => run({ activityType }))).map(({ type }) => type)).toEqual(['swim', 'ride', 'run'])
  })

  test('leaves out lifting, false starts and activities with no day; an unknown sport is other', () => {
    const undated: GarminActivity = { activityType: 'running', duration: 1800000 }
    const activities = [run({ activityType: 'strength_training' }), run({ duration: 42000 }), undated, run({ activityType: 'curling' })]
    expect(readGarminActivities(activities).map(({ type }) => type)).toEqual(['other'])
  })

  test('puts the oldest first', () => {
    const dates = readGarminActivities([run(), run({ startTimeLocal: Date.UTC(2025, 5, 1) })]).map(({ date }) => date)
    expect(dates).toEqual(['2025-06-01', '2026-01-05'])
  })
})

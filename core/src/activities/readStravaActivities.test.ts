import { describe, expect, test } from 'vitest'
import type { StravaActivity } from './readStravaActivities.ts'
import { readStravaActivities } from './readStravaActivities.ts'

/** A made-up run in the evening of June 5 in Toronto, which is June 6 in UTC. */
const run = (changes: StravaActivity = {}): StravaActivity => ({
  'Activity Date': 'Jun 6, 2024, 1:30:00 AM',
  'Activity Type': 'Run',
  'Elapsed Time': '1187.0',
  'Moving Time': '1117.0',
  Distance: '2766.8',
  'Elevation Gain': '16.1',
  'Average Heart Rate': '142.4',
  'Max Heart Rate': '164.0',
  Calories: '198.0',
  ...changes
})
const read = (...activities: StravaActivity[]) => readStravaActivities(activities, '2024-08-30', 'America/Toronto')

describe('readStravaActivities', () => {
  test('gives a run on the day it was there', () => {
    expect(read(run())).toEqual([{
      date: '2024-06-05',
      type: 'run',
      meters: 2767,
      seconds: 1117,
      total_seconds: 1187,
      climb_meters: 16,
      average_heart_rate: 142,
      max_heart_rate: 164,
      calories: 198,
      source: 'strava'
    }])
  })

  test('leaves out what was not measured', () => {
    const row = run({ 'Activity Type': 'Rowing', 'Moving Time': '', Distance: '0.0', 'Elevation Gain': '', 'Average Heart Rate': '', 'Max Heart Rate': '', Calories: '' })
    expect(read(row)).toEqual([{ date: '2024-06-05', type: 'row', seconds: 1187, total_seconds: 1187, source: 'strava' }])
  })

  test('stops at the first day of the other source', () => {
    expect(read(run({ 'Activity Date': 'Aug 31, 2024, 3:59:00 AM' }), run({ 'Activity Date': 'Aug 30, 2024, 3:59:00 AM' })).map(({ date }) => date)).toEqual(['2024-08-29'])
  })

  test('leaves out lifting, unclear workouts, false starts and lines with no date', () => {
    expect(read(run({ 'Activity Type': 'Weight Training' }), run({ 'Activity Type': 'Workout' }), run({ 'Elapsed Time': '20' }), run({ 'Activity Date': '' }), {})).toEqual([])
  })

  test('never passes on its name, description or id, and puts the oldest first', () => {
    const named = run({ 'Activity ID': '123', 'Activity Name': 'Run in Sometown', 'Activity Description': 'x', 'Activity Date': 'Jul 1, 2024, 3:00:00 PM' })
    expect(read(named, run())).toEqual([...read(run()), ...read(run({ 'Activity Date': 'Jul 1, 2024, 3:00:00 PM' }))])
  })
})

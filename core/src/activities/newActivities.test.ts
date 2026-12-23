import { expect, test } from 'vitest'
import { newActivities } from './newActivities.ts'
import type { NewActivity } from './types.ts'

const run: NewActivity = { date: '2026-01-05', type: 'run', seconds: 1800, meters: 5000, source: 'garmin' }

test('leaves out what is stored, whatever else its row has', () => {
  const longer: NewActivity = { ...run, meters: 5200 }
  expect(newActivities([run, longer], [{ ...run, calories: 400 }])).toEqual([longer])
})

test('takes an activity that is in the export twice once', () => {
  expect(newActivities([run, { ...run }], [])).toEqual([run])
})

test('knows one with no distance again', () => {
  const cardio: NewActivity = { date: '2026-01-05', type: 'cardio', seconds: 1800 }
  expect(newActivities([cardio], [{ ...cardio }])).toEqual([])
})

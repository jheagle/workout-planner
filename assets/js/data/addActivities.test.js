/**
 * @jest-environment node
 */
import { setUp } from 'test-filesystem'
import { addActivities } from './addActivities.js'
import { query } from './index.js'
import { createTestDatabase } from './testDatabase.js'

const databasePath = 'add-activities-test-database/'
setUp.setDefaults(databasePath)

beforeEach(() => setUp.beforeEach().then(() => createTestDatabase(databasePath)))
afterEach(setUp.afterEach)

const run = { date: '2026-01-05', type: 'run', meters: 5000, seconds: 1800, total_seconds: 1815, source: 'garmin' }
const swim = { date: '2026-01-07', type: 'swim', setting: 'pool', meters: 700, seconds: 660, source: 'garmin' }

describe('addActivities', () => {
  test('stores what is new, and only that', async () => {
    expect(await addActivities([run])).toBe('Added 1 of 1 activities, 2026-01-05 to 2026-01-05: run 1')
    expect(await addActivities([run, swim])).toBe('Added 1 of 2 activities, 2026-01-07 to 2026-01-07: swim 1')
    expect(await addActivities([run, swim])).toBe('Added 0 of 2 activities')
    const [rows] = await query('read activities sort date')
    expect(rows).toEqual([{ _id: expect.any(String), ...run }, { _id: expect.any(String), ...swim }])
  })

  test('changes nothing in a dry run', async () => {
    expect(await addActivities([run], { dryRun: true })).toBe('Would add 1 of 1 activities, 2026-01-05 to 2026-01-05: run 1')
    expect((await query('read activities'))[0]).toEqual([])
  })
})

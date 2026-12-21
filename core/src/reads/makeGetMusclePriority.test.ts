// @vitest-environment node
import { query, quote } from 'json-fs-query'
import { setUp } from 'test-filesystem'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { InsertedRows } from '../test/testDatabase.ts'
import { createTestDatabase, muscle } from '../test/testDatabase.ts'
import { makeGetMusclePriority } from './makeGetMusclePriority.ts'

const databasePath = 'muscle-priority-test-database/'
setUp.setDefaults(databasePath)

let inserted: InsertedRows = {}

beforeEach(() => setUp.beforeEach().then(async () => { inserted = await createTestDatabase(databasePath) }))
afterEach(setUp.afterEach)

describe('getMusclePriority', () => {
  const getMusclePriority = makeGetMusclePriority(query)

  test('joins workouts to each exercise\'s own muscles and ranks, not another exercise\'s', async () => {
    // A second exercise working Pectorals at a smaller share: the old merge picked one link per muscle for every
    // exercise, so one of the two exercises got the other's rank
    const [[fly]] = await query("insert exercises values name = 'Pec Fly', description = ''") as [[{ _id: string }]]
    await query(`insert exercise_muscle values exercise_id = ${quote(fly._id)}, muscle_id = ${quote(muscle('chest')(inserted))}, muscle_rank = 50`)
    await query(`insert workouts values exercise_id = ${quote(fly._id)}, sets = 2, reps = 10, order = 3, date = '2024-06-05'`)

    // 3 days after the seed data's most recent workout (2024-06-05); local midnight, only the local date counts
    const result = await getMusclePriority(new Date(2024, 5, 8))

    expect(result).toHaveLength(14)
    // every muscle the seed data never links an exercise to needs priority, with no history at all
    const neverWorked = result.filter(row => row.daysSinceLastWorked === Infinity)
    expect(neverWorked).toHaveLength(11)
    neverWorked.forEach(row => { expect(row.needsPriority).toBe(true) })

    // Pectorals: bench press 3 sets on 06-02 and 06-05 (100%) = 6, plus the fly 2 sets at 50% = 1; 3 days since worked
    const pectorals = result.find(row => row.name === 'Pectorals')
    expect(pectorals?.weeklySets).toBe(7)
    expect(pectorals?.daysSinceLastWorked).toBe(3)
    expect(pectorals?.timesWorkedThisWeek).toBe(2)
    expect(pectorals?.needsPriority).toBe(true)
  })
})

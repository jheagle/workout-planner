// @vitest-environment node
import { query, quote } from 'json-fs-query'
import { setUp } from 'test-filesystem'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createTestDatabase, exercise, idOf, seedRows, type SeedRows } from '../test/testDatabase.ts'
import { makeGetPlannedDays } from './makeGetPlannedDays.ts'

const databasePath = 'planned-days-test-database/'
setUp.setDefaults(databasePath)

/**
 * A plan's row: two weeks from 2026-12-14, a bench press goal.
 * @param status - 'active', or 'replaced' for an older plan
 * @param summary - tells the plans apart
 */
const plan = (status: string, summary: string) => ({
  created: '2026-12-08',
  status,
  start_date: '2026-12-14',
  weeks: 2,
  goal_exercise_id: exercise('Bench Press'),
  goal_weight: '205',
  goal_unit: 'lbs',
  goal_reps: 1,
  summary
})

const active = idOf('plans', 'Active plan', 'summary')
const replaced = idOf('plans', 'Old plan', 'summary')

/** Seed data plus an active plan (and a replaced one, never read), its workouts out of date and day order. */
const withPlans: SeedRows = {
  ...seedRows,
  plans: [plan('replaced', 'Old plan'), plan('active', 'Active plan')],
  planned_workouts: [
    { plan_id: active, date: '2026-12-21', week: 2, kind: 'test', exercise_id: exercise('Bench Press'), sets: 1, reps: 1, weight: '205', unit: 'lbs', order: 0 },
    { plan_id: active, date: '2026-12-14', week: 1, kind: 'build', exercise_id: exercise('Squat'), sets: 2, reps: 10, order: 1 },
    { plan_id: active, date: '2026-12-14', week: 1, kind: 'build', exercise_id: exercise('Bench Press'), sets: 3, reps: 5, weight: '185', unit: 'lbs', order: 0 },
    { plan_id: active, date: '2026-12-17', week: 1, kind: 'build', exercise_id: exercise('Bench Press'), sets: 2, reps: 8, weight: '165', unit: 'lbs', order: 0 },
    { plan_id: replaced, date: '2026-12-15', week: 1, kind: 'build', exercise_id: exercise('Deadlift'), sets: 3, reps: 5, order: 0 }
  ]
}

afterEach(setUp.afterEach)

describe('getPlannedDays', () => {
  const getPlannedDays = makeGetPlannedDays({ query, quote })

  describe('with a saved plan', () => {
    beforeEach(() => setUp.beforeEach().then(() => createTestDatabase(databasePath, withPlans)))

    test('reads the next days of the active plan from a date on, two by default', async () => {
      const days = await getPlannedDays('2026-12-15')
      expect(days.map(day => [day.date, day.week, day.kind, day.exercises?.map(each => each.name)])).toEqual([
        ['2026-12-17', 1, 'build', ['Bench Press']],
        ['2026-12-21', 2, 'test', ['Bench Press']]
      ])
    })

    test('keeps each day\'s exercises in order, with their names; no weight for bodyweight work', async () => {
      const [day] = await getPlannedDays('2026-12-01', 1)
      expect(day?.exercises?.map(each => [each.name, each.sets, each.reps, each.weight])).toEqual([
        ['Bench Press', 3, 5, '185'],
        ['Squat', 2, 10, undefined]
      ])
    })

    test('reads as many days as asked, and none past the plan\'s end', async () => {
      expect(await getPlannedDays('2026-12-01', 5)).toHaveLength(3)
      expect(await getPlannedDays('2026-12-22')).toEqual([])
    })
  })

  test('no saved plan reads as no planned days', async () => {
    await setUp.beforeEach()
    await createTestDatabase(databasePath)
    expect(await getPlannedDays('2026-12-01')).toEqual([])
  })
})

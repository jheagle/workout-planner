/**
 * @jest-environment node
 */
import { setUp } from 'test-filesystem'
import { query, quote } from '../data/index.js'
import { createTestDatabase } from '../data/testDatabase.js'
import { buildPlanContext } from '#core/planner/buildPlanContext.ts'
import { planRequest } from '#core/planner/planRequest.ts'
import { readPlanRows } from './readPlanRows.js'
import { joshuaProfile } from './gymProfile.js'

const databasePath = 'plan-context-test-database/'
setUp.setDefaults(databasePath)

beforeEach(() => setUp.beforeEach().then(() => createTestDatabase(databasePath)))
afterEach(setUp.afterEach)

describe('readPlanRows against a real database', () => {
  test('reads every record a plan needs, and builds a context from them', async () => {
    const rows = await readPlanRows(query)
    expect(rows.muscles).toHaveLength(14)
    expect(rows.exercises).toHaveLength(3)
    expect(rows.exerciseMuscle).toHaveLength(3)
    expect(rows.exerciseEquipment).toEqual([])
    expect(rows.workouts).toHaveLength(6)

    const bench = rows.exercises.find(row => row.name === 'Bench Press')
    const goal = { exerciseId: bench._id, weight: { amount: 135, unit: 'lbs' }, reps: 10, weeks: 8 }
    const context = buildPlanContext({ goal, profile: joshuaProfile, rows, today: new Date(2024, 5, 8) })
    // 120 x (1 + 10/30) = 160
    expect(context.goal.estimatedMax).toEqual({ amount: 160, unit: 'lbs' })
    expect(context.exercises).toHaveLength(3)
  })

  test('an exercise added in the app keeps its name on the device: the plan request has a label and its muscles', async () => {
    const [[chest]] = await query("read muscles where key = 'chest'")
    const [[added]] = await query("insert exercises values (name = 'Press after my surgery', description = 'private', custom = true)")
    await query(`insert exercise_muscle values (exercise_id = ${quote(added._id)}, muscle_id = ${quote(chest._id)}, muscle_rank = 100)`)
    const rows = await readPlanRows(query)
    const bench = rows.exercises.find(row => row.name === 'Bench Press')
    const goal = { exerciseId: bench._id, weight: { amount: 135, unit: 'lbs' }, reps: 10, weeks: 8 }
    const context = buildPlanContext({ goal, profile: joshuaProfile, rows, today: new Date(2024, 5, 8) })
    expect(context.exercises.map(({ name }) => name)).toContain('Press after my surgery')
    const request = planRequest(context)
    expect(JSON.stringify(request)).not.toMatch(/surgery|private/)
    expect(request.exercises.find(({ name }) => name === 'custom exercise 1').muscles.map(({ name }) => name)).toEqual(['Pectorals'])
    expect(request.exercises.map(({ name }) => name)).toContain('Bench Press')
  })
})

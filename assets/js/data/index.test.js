/**
 * @jest-environment node
 */
import { setUp } from 'test-filesystem'
import { describe as describeEntities, query } from './index.js'
import { createTestDatabase } from './testDatabase.js'

const databasePath = 'index-test-database/'
setUp.setDefaults(databasePath)

beforeEach(() => setUp.beforeEach().then(() => createTestDatabase(databasePath)))
afterEach(setUp.afterEach)

describe('data', () => {
  test('describe() lists every record the real database/ defines', async () => {
    const entities = await describeEntities()
    // In any order: a migration that rebuilds a record lists it again at the end (WP-60)
    expect([...entities].sort()).toEqual(['activities.json', 'body_weights.json', 'categories.json', 'equipment.json', 'exercise_category.json',
      'exercise_equipment.json', 'exercise_muscle.json', 'exercises.json', 'muscles.json', 'planned_workouts.json', 'plans.json',
      'workouts.json'])
  })

  test('query() reads workout rows', async () => {
    const [rows] = await query("read workouts where date = '2024-06-02'")
    expect(rows).toHaveLength(3)
    expect(rows.every(row => row.date === '2024-06-02')).toBe(true)
  })

  test('query() resolves workouts to their exercise and muscles via joins', async () => {
    const queryString = 'read workouts.muscles' +
      ' on workouts.exercise_id = exercises._id' +
      ' and on exercises._id = exercise_muscle.exercise_id' +
      ' and on exercise_muscle.muscle_id = muscles._id' +
      ' merge muscles._id with exercise_muscle.muscle_id' +
      " where date = '2024-06-02'"
    const [rows] = await query(queryString)
    const benchPressRow = rows.find(row => row.order === 0)
    expect(benchPressRow.muscles).toHaveLength(1)
    expect(benchPressRow.muscles[0].name).toBe('Pectorals')
  })
})

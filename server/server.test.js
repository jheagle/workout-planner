/**
 * @jest-environment node
 */
import { setUp } from 'test-filesystem'
import { configure, query, quote } from '../assets/js/data/index.js'
import { createTestDatabase, muscle } from '../assets/js/data/testDatabase.js'
import { localDate } from '#core/dates/localDate.ts'
import { savePlan } from '../assets/js/plan/savePlan.js'
import { createApp, plannedDaysParams } from './server.js'
import { checkPacked } from 'json-fs-query'
import fs from 'fs'

const databasePath = 'server-test-database/'
configure({ databasePath })
setUp.setDefaults(databasePath)

let server
let baseUrl
// The seed rows' generated ids: the Bench Press exercise, the first workout, and a muscle's by key
let benchPress
let firstWorkout
let muscleId

beforeEach(async () => {
  await setUp.beforeEach()
  const inserted = await createTestDatabase(databasePath)
  benchPress = inserted.exercises.find(row => row.name === 'Bench Press')._id
  firstWorkout = inserted.workouts[0]._id
  muscleId = key => muscle(key)(inserted)
  server = createApp()
  await new Promise(resolve => server.listen(0, resolve))
  baseUrl = `http://localhost:${server.address().port}`
})

afterEach(async () => {
  await new Promise(resolve => server.close(resolve))
  await setUp.afterEach()
})

describe('workout-planner API', () => {
  test('GET /api/muscle-priority returns the real muscle priority ranking', async () => {
    const response = await fetch(`${baseUrl}/api/muscle-priority`)
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body).toHaveLength(14)
  })

  test('GET /api/exercises-for-muscle returns exercises linked to a real muscle', async () => {
    const response = await fetch(`${baseUrl}/api/exercises-for-muscle?muscleId=${muscleId('chest')}`)
    const body = await response.json()
    expect(body).toHaveLength(1)
    expect(body[0].name).toBe('Bench Press')
  })

  test('GET /api/exercises-for-muscle returns nothing for a muscle with no linked exercise yet', async () => {
    const response = await fetch(`${baseUrl}/api/exercises-for-muscle?muscleId=${muscleId('biceps')}`)
    const body = await response.json()
    expect(body).toHaveLength(0)
  })

  test('GET /api/last-session returns the most recent real session for an exercise', async () => {
    const response = await fetch(`${baseUrl}/api/last-session?exerciseId=${benchPress}`)
    const body = await response.json()
    expect(body.date).toBe('2024-06-05')
  })

  test('GET /api/last-session returns null for an exercise never logged', async () => {
    const response = await fetch(`${baseUrl}/api/last-session?exerciseId=999`)
    const body = await response.json()
    expect(body).toBeNull()
  })

  test('POST /api/workouts logs a new real entry', async () => {
    const response = await fetch(`${baseUrl}/api/workouts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exerciseId: benchPress, weight: 125, unit: 'lbs', sets: 3, reps: 8, date: '2024-06-12' })
    })
    expect(response.status).toBe(200)
    const body = await response.json()
    expect([body.weight, body.unit]).toEqual(['125', 'lbs'])
  })

  test('PATCH /api/workouts/:id updates a real entry', async () => {
    const response = await fetch(`${baseUrl}/api/workouts/${firstWorkout}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weight: 55, unit: 'kg', reps: 12 })
    })
    const body = await response.json()
    expect([body.weight, body.unit]).toEqual(['55', 'kg'])
    expect(body.reps).toBe(12)
  })

  test('POST /api/exercises creates a real exercise linked to the given muscles', async () => {
    const response = await fetch(`${baseUrl}/api/exercises`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Overhead Press',
        description: 'Standing barbell press',
        muscleAssignments: [{ muscleId: muscleId('delts'), rank: 100 }]
      })
    })
    const body = await response.json()
    expect(body.name).toBe('Overhead Press')
  })

  test("another site's page gets nothing, and can't write", async () => {
    const headers = { Origin: 'https://example.com', 'Content-Type': 'text/plain' }
    const read = await fetch(`${baseUrl}/api/muscle-priority`, { headers })
    expect([read.status, read.headers.get('access-control-allow-origin')]).toEqual([403, null])
    const write = await fetch(`${baseUrl}/api/exercises`, { method: 'POST', headers, body: JSON.stringify({ name: 'Not mine' }) })
    expect(write.status).toBe(403)
    const [rows] = await query("read exercises where name = 'Not mine'")
    expect(rows).toEqual([])
  })

  test("this computer's own page may read the answers", async () => {
    const response = await fetch(`${baseUrl}/api/muscle-priority`, { headers: { Origin: 'http://localhost:8080' } })
    expect([response.status, response.headers.get('access-control-allow-origin')]).toEqual([200, 'http://localhost:8080'])
  })

  test('text in place of a number is refused, not run as part of the query', async () => {
    const response = await fetch(`${baseUrl}/api/workouts/${firstWorkout}`, { method: 'PATCH', body: JSON.stringify({ reps: "1, note = 'changed'" }) })
    expect([response.status, await response.json()]).toEqual([400, { error: 'reps must be a number' }])
  })

  test('an unknown route returns 404', async () => {
    const response = await fetch(`${baseUrl}/api/nope`)
    expect(response.status).toBe(404)
  })

  test('PATCH /api/workouts/:id on an id that matches nothing is a no-op, not an error', async () => {
    const response = await fetch(`${baseUrl}/api/workouts/999`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reps: 10 })
    })
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body).toBeNull()
  })

  test('a write that fails for a real reason returns 400 with that real error message', async () => {
    const response = await fetch(`${baseUrl}/api/workouts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sets: 3, reps: 8, date: '2024-06-12' }) // missing required exerciseId
    })
    expect(response.status).toBe(400)
    const body = await response.json()
    expect(body.error).toMatch(/Failed to interpret/)
  })

  test('a write packs the database again, so the page reads each record in one request', async () => {
    const response = await fetch(`${baseUrl}/api/workouts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exerciseId: benchPress, weightEffort: '125lbs', sets: 3, reps: 8, date: '2024-06-12' })
    })
    expect(response.status).toBe(200)
    const packedWorkouts = JSON.parse(fs.readFileSync(`${databasePath}__packed/workouts.json`, 'utf8'))
    expect(JSON.stringify(packedWorkouts)).toContain('2024-06-12')
    expect(await checkPacked()).toEqual({ stale: [], orphaned: [] })
  })

  describe('GET /api/planned-days', () => {
    // A two-week plan: bench on Monday and Thursday of week 1, then a one-rep test on week 2's Monday
    const savePlanFor = () => savePlan(query, quote, {
      plan: {
        summary: 'Two weeks.',
        weeks: [
          {
            week: 1,
            days: [
              { dayOfWeek: 1, exercises: [{ exerciseId: benchPress, equipmentId: 'barbell', sets: 3, reps: 5, weight: { amount: 185, unit: 'lbs' } }] },
              { dayOfWeek: 4, exercises: [{ exerciseId: benchPress, equipmentId: 'barbell', sets: 2, reps: 8, weight: { amount: 165, unit: 'lbs' } }] }
            ]
          },
          { week: 2, days: [{ dayOfWeek: 1, exercises: [{ exerciseId: benchPress, equipmentId: 'barbell', sets: 1, reps: 1, weight: { amount: 205, unit: 'lbs' } }] }] }
        ]
      },
      schedule: [
        { week: 1, startDate: '2026-12-14', phase: 'bulk', kind: 'build' },
        { week: 2, startDate: '2026-12-21', phase: 'bulk', kind: 'test' }
      ],
      goal: { exerciseId: benchPress, weight: { amount: 205, unit: 'lbs' }, reps: 1, weeks: 2 },
      model: 'claude-haiku-5-5'
    })

    test('returns nothing when no plan is saved', async () => {
      const response = await fetch(`${baseUrl}/api/planned-days?from=2026-12-01`)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual([])
    })

    test('returns the next planned days from a date, two by default, each with its exercises by name', async () => {
      await savePlanFor()
      const response = await fetch(`${baseUrl}/api/planned-days?from=2026-12-15`)
      expect(response.status).toBe(200)
      const days = await response.json()
      expect(days.map(({ date, week, kind }) => [date, week, kind])).toEqual([
        ['2026-12-17', 1, 'build'],
        ['2026-12-21', 2, 'test']
      ])
      expect(days[0].exercises.map(({ name, sets, reps, weight, unit }) => [name, sets, reps, weight, unit]))
        .toEqual([['Bench Press', 2, 8, '165', 'lbs']])
    })

    test('days sets how many planned days come back', async () => {
      await savePlanFor()
      const response = await fetch(`${baseUrl}/api/planned-days?from=2026-12-01&days=1`)
      expect((await response.json()).map(day => day.date)).toEqual(['2026-12-14'])
    })

    test.each([
      ['from=12/14/2026', 'from must be a date as YYYY-MM-DD'],
      ['days=0', 'days must be a whole number from 1 to 28'],
      ['days=1.5', 'days must be a whole number from 1 to 28'],
      ['days=two', 'days must be a whole number from 1 to 28']
    ])('a bad query (%s) returns 400 with the reason', async (search, reason) => {
      const response = await fetch(`${baseUrl}/api/planned-days?${search}`)
      expect(response.status).toBe(400)
      expect((await response.json()).error).toBe(reason)
    })
  })
})

describe('plannedDaysParams', () => {
  test('defaults to today and two days', () => {
    expect(plannedDaysParams(new URLSearchParams())).toEqual({ from: localDate(), days: 2 })
  })
})

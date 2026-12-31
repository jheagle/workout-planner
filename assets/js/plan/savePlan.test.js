/**
 * @jest-environment node
 */
import { setUp } from 'test-filesystem'
import { configure, query, quote } from '../data/index.js'
import { createTestDatabase, exercise } from '../data/testDatabase.js'
import { plannedDays } from '#core/plan/plannedDays.ts'
import { dayDate, planRows, savePlan } from './savePlan.js'

const databasePath = 'save-plan-test-database/'
setUp.setDefaults(databasePath)

/** The planned days as the app reads them. */
const getPlannedDays = async (from, days = 2) => {
  const [[plans], [workouts], [exercises]] = await Promise.all(['plans', 'planned_workouts', 'exercises'].map(record => query(`read ${record}`)))
  return plannedDays(plans, workouts, exercises, from).slice(0, days)
}

const schedule = [
  { week: 1, startDate: '2026-12-14', phase: 'bulk', kind: 'build' },
  { week: 2, startDate: '2026-12-21', phase: 'bulk', kind: 'test' }
]
const goal = { exerciseId: 'bench', weight: { amount: 205, unit: 'lbs' }, reps: 1, weeks: 2 }
const planFor = (bench, squat) => ({
  summary: 'Two weeks.',
  weeks: [
    {
      week: 1,
      days: [
        {
          dayOfWeek: 1,
          exercises: [
            { exerciseId: bench, equipmentId: 'barbell', sets: 3, reps: 5, weight: { amount: 185, unit: 'lbs' } },
            { exerciseId: squat, equipmentId: null, sets: 2, reps: 10, weight: null }
          ]
        },
        { dayOfWeek: 4, exercises: [{ exerciseId: bench, equipmentId: 'barbell', sets: 2, reps: 8, weight: { amount: 165, unit: 'lbs' } }] }
      ]
    },
    { week: 2, days: [{ dayOfWeek: 1, exercises: [{ exerciseId: bench, equipmentId: 'barbell', sets: 1, reps: 1, weight: { amount: 205, unit: 'lbs' } }] }] }
  ]
})

describe('dayDate', () => {
  test('counts from the week\'s Monday, across a month end', () => {
    expect(dayDate('2026-12-14', 1)).toBe('2026-12-14')
    expect(dayDate('2026-12-28', 7)).toBe('2027-01-03')
  })
})

describe('planRows', () => {
  test('one dated row per planned exercise, in order, with the week\'s kind; no weight for bodyweight work', () => {
    const rows = planRows({ plan: planFor('bench', 'squat'), schedule, goal, model: 'claude-haiku-5-5', created: '2026-12-08' })
    expect(rows.plan).toEqual({
      created: '2026-12-08',
      status: 'active',
      start_date: '2026-12-14',
      weeks: 2,
      goal_exercise_id: 'bench',
      goal_weight: '205',
      goal_unit: 'lbs',
      goal_reps: 1,
      summary: 'Two weeks.',
      model: 'claude-haiku-5-5'
    })
    expect(rows.workouts.map(row => [row.date, row.week, row.kind, row.exercise_id, row.sets, row.reps, row.weight, row.unit, row.order])).toEqual([
      ['2026-12-14', 1, 'build', 'bench', 3, 5, '185', 'lbs', 0],
      ['2026-12-14', 1, 'build', 'squat', 2, 10, undefined, undefined, 1],
      ['2026-12-17', 1, 'build', 'bench', 2, 8, '165', 'lbs', 0],
      ['2026-12-21', 2, 'test', 'bench', 1, 1, '205', 'lbs', 0]
    ])
  })

  test('refuses a week the schedule doesn\'t have', () => {
    const plan = { summary: '', weeks: [{ week: 3, days: [] }] }
    expect(() => planRows({ plan, schedule, goal })).toThrow('Week 3 is not in the schedule')
  })
})

describe('savePlan', () => {
  let inserted
  beforeEach(() => setUp.beforeEach()
    .then(() => createTestDatabase(databasePath))
    .then(rows => { inserted = rows }))
  afterEach(setUp.afterEach)

  test('saves the plan and its workouts apart from history, and the next planned days read back by date', async () => {
    const bench = String(exercise('Bench Press')(inserted))
    const squat = String(exercise('Squat')(inserted))
    configure({ databasePath })
    const saved = await savePlan(query, quote, { plan: planFor(bench, squat), schedule, goal, model: 'claude-haiku-5-5' })
    expect(saved.workouts).toBe(4)
    expect(saved.replaced).toBe(0)

    // History reads never see planned work
    const [workouts] = await query('read workouts')
    expect(workouts).toHaveLength(6)

    const days = await getPlannedDays('2026-12-15')
    expect(days.map(day => [day.date, day.kind, day.exercises.map(each => each.name)])).toEqual([
      ['2026-12-17', 'build', ['Bench Press']],
      ['2026-12-21', 'test', ['Bench Press']]
    ])
    expect((await getPlannedDays('2026-12-01', 1))[0].exercises.map(each => [each.name, each.weight]))
      .toEqual([['Bench Press', '185'], ['Squat', undefined]])
  })

  test('a new plan replaces the active one, and only the active plan is read', async () => {
    const bench = String(exercise('Bench Press')(inserted))
    const squat = String(exercise('Squat')(inserted))
    configure({ databasePath })
    await savePlan(query, quote, { plan: planFor(bench, squat), schedule, goal })
    const later = [{ week: 1, startDate: '2027-01-04', kind: 'build' }, { week: 2, startDate: '2027-01-11', kind: 'test' }]
    const second = await savePlan(query, quote, { plan: planFor(squat, bench), schedule: later, goal })
    expect(second.replaced).toBe(1)

    const [plans] = await query('read plans')
    expect(plans.map(plan => plan.status).sort()).toEqual(['active', 'replaced'])
    const days = await getPlannedDays('2026-12-01', 1)
    expect(days[0].date).toBe('2027-01-04')
    expect(days[0].exercises[0].name).toBe('Squat')
  })

  test('no saved plan reads as no planned days', async () => {
    configure({ databasePath })
    expect(await getPlannedDays('2026-12-01')).toEqual([])
  })
})

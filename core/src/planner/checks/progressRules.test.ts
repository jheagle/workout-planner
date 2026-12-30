import { describe, expect, test } from 'vitest'
import type { GymProfile } from '../../gym/types.ts'
import { equipmentId, fixtureGoal, fixtureId, fixtureProfile, fixtureRows, fixtureWorkout, muscleId, validPlan } from '../fixture.ts'
import type { PlanRows } from '../types.ts'
import { checkWith, dayOf, itemOf } from './checkWith.ts'
import { goalLiftDaysDiffer } from './goalLiftDaysDiffer.ts'
import { goalLiftKeepsClimbing } from './goalLiftKeepsClimbing.ts'
import { lastWeekTestsGoal } from './lastWeekTestsGoal.ts'
import { lighterWeeksAreLighter } from './lighterWeeksAreLighter.ts'
import type { ProposedExercise, ProposedPlan } from './types.ts'
import { weightsRiseGradually } from './weightsRiseGradually.ts'

const BENCH = 0
const RULES = [weightsRiseGradually, lighterWeeksAreLighter, goalLiftKeepsClimbing, goalLiftDaysDiffer, lastWeekTestsGoal]

/** Sets one exercise's weight on every day of a week. */
const setWeight = (plan: ProposedPlan, week: number, exercise: number, amount: number): void => {
  for (const day of [0, 1, 2]) itemOf(plan, week, day, exercise).weight = { amount, unit: 'lbs' }
}

const longGoal = { ...fixtureGoal(), weeks: 8 }

/** Eight weeks: week 4 is lighter, 7 the taper, 8 the test. */
const longPlan = (): ProposedPlan => {
  const weeks = [[165, 225, 3], [170, 230, 3], [170, 235, 3], [165, 230, 1], [175, 240, 3], [175, 245, 3], [175, 250, 2], [175, 250, 3]] as const
  const plan = { summary: '', weeks: weeks.map((_, index) => ({ week: index + 1, days: dayCopies() })) }
  weeks.forEach(([bench, squat, sets], week) => {
    setWeight(plan, week, BENCH, bench)
    setWeight(plan, week, 1, squat)
    for (const item of plan.weeks[week]?.days.flatMap(({ exercises }) => exercises) ?? []) item.sets = sets
  })
  return plan
}

const dayCopies = () => validPlan().weeks[0]?.days ?? []

test('plans that follow the schedule pass them all', () => {
  for (const rule of RULES) {
    expect(checkWith(rule)).toEqual([])
    expect(checkWith(rule, { plan: longPlan(), goal: longGoal })).toEqual([])
  }
})

describe('weightsRiseGradually', () => {
  test('the top weight rises at most 10% a week, from the last session', () => {
    const plan = validPlan()
    setWeight(plan, 0, BENCH, 185)
    setWeight(plan, 2, BENCH, 205)
    expect(checkWith(weightsRiseGradually, { plan })).toEqual([
      { path: 'weeks[0].days[0].exercises[0].weight', message: 'Barbell bench press jumps from 165 to 185 lbs after the last session; at most 181.5 lbs in week 1' },
      { path: 'weeks[2].days[0].exercises[0].weight', message: 'Barbell bench press jumps from 170 to 205 lbs after week 2; at most 187 lbs in week 3' }
    ])
  })

  test('one step is always allowed, also when it is more than 10%', () => {
    const plan = validPlan()
    ;[170, 170, 195, 195].forEach((amount, week) => { setWeight(plan, week, BENCH, amount) })
    const withStep = (step: number): Partial<GymProfile> => ({ equipment: { ...fixtureProfile().equipment, barbell: { unit: 'lbs', min: 45, step } } })
    expect(checkWith(weightsRiseGradually, { plan, profile: withStep(25) })).toEqual([])
    expect(checkWith(weightsRiseGradually, { plan, profile: withStep(5) })).toHaveLength(1)
  })

  test('weights climb more slowly in a cut', () => {
    const plan = validPlan()
    setWeight(plan, 2, BENCH, 180)
    expect(checkWith(weightsRiseGradually, { plan, profile: { phases: [{ phase: 'cut', from: '2026-11-01' }] } })).toEqual([{
      path: 'weeks[2].days[0].exercises[0].weight', message: 'Barbell bench press jumps from 170 to 180 lbs after week 2; at most 178.5 lbs in week 3'
    }])
  })

  test('after a lighter week the climb goes on from the build week before it', () => {
    const plan = longPlan()
    setWeight(plan, 3, BENCH, 135) // week 5's 175 is a jump from 135, but not from week 3's 170
    expect(checkWith(weightsRiseGradually, { plan, goal: longGoal })).toEqual([])
  })
})

describe('an assisted machine', () => {
  const profile: Partial<GymProfile> = {
    equipment: { ...fixtureProfile().equipment, assisted_machine: { unit: 'lbs', min: 10, step: 10, assisted: true } },
    repMaxes: { [fixtureId('pullup')]: 2 },
    assistedVersions: { [fixtureId('assisted')]: fixtureId('pullup') }
  }

  /** With a last session at this much help, or none. */
  const rowsWith = (help: `${number}` | null): PlanRows => {
    const rows = fixtureRows()
    rows.exercises.push({ _id: fixtureId('assisted'), name: 'Assisted pull-up' })
    rows.exerciseMuscle.push({ exercise_id: fixtureId('assisted'), muscle_id: muscleId('lats'), muscle_rank: 100 })
    rows.exerciseEquipment.push({ exercise_id: fixtureId('assisted'), equipment_id: equipmentId('assisted_machine') })
    rows.bodyWeights = [{ _id: crypto.randomUUID(), date: '2026-11-01', weight: '180', unit: 'lbs' }]
    if (help) rows.workouts.push(fixtureWorkout('assisted', { date: '2026-11-23', sets: 2, reps: 8, weight: help, unit: 'lbs' }))
    return rows
  }

  /** The assisted pull-up once a week, with each week's counterweight. */
  const planOf = (counterweights: number[]): ProposedPlan => ({
    summary: '',
    weeks: counterweights.map((amount, index) => ({
      week: index + 1,
      days: [{ dayOfWeek: 1, exercises: [{ exerciseId: 'assisted', equipmentId: 'assisted_machine', sets: 1, reps: 8, weight: { amount, unit: 'lbs' } }] }]
    }))
  })
  const climb = (counterweights: number[], help: `${number}` | null = '60') =>
    checkWith(weightsRiseGradually, { plan: planOf(counterweights), profile, rows: rowsWith(help) })

  test('the counterweight drops at most one step a week; more help is always fine', () => {
    expect(climb([50, 40, 40, 30])).toEqual([])
    expect(climb([70, 80, 70, 60])).toEqual([])
    expect(climb([40, 30, 30, 20])).toEqual([{
      path: 'weeks[0].days[0].exercises[0].weight',
      message: 'Assisted pull-up drops from 60 to 40 lbs of counterweight after the last session; at most one step (10) less a week, so 50 lbs or more'
    }])
  })

  test("a week's hardest set is the one with the least help", () => {
    const plan = planOf([50, 40, 40, 30])
    dayOf(plan, 1, 0).exercises.push({ ...itemOf(plan, 1, 0, 0), weight: { amount: 30, unit: 'lbs' } })
    expect(checkWith(weightsRiseGradually, { plan, profile, rows: rowsWith('60') })).toMatchObject([{ path: 'weeks[1].days[0].exercises[1].weight' }])
  })

  test('without a last session it starts from its starting point', () => {
    // 2 pull-ups at 180 lbs: 8 reps need about 28 lbs of help, so 30
    expect(climb([20, 10, 10, 10], null)).toEqual([])
    expect(climb([10, 10, 10, 10], null)).toEqual([{
      path: 'weeks[0].days[0].exercises[0].weight',
      message: 'Assisted pull-up drops from 30 to 10 lbs of counterweight after its starting point; at most one step (10) less a week, so 20 lbs or more'
    }])
  })

  test("a lighter week has the build week's help or more", () => {
    const plan = planOf([60, 50, 40, 30, 30, 20, 20, 10])
    expect(checkWith(lighterWeeksAreLighter, { plan, goal: longGoal, profile, rows: rowsWith('60') })).toContainEqual({
      path: 'weeks[3].days[0].exercises[0].weight',
      message: 'Assisted pull-up is harder (less counterweight) than in week 3 (40 lbs); a lighter week keeps it there or above'
    })
  })
})

describe('added weight (a dip belt)', () => {
  const profile: Partial<GymProfile> = {
    equipment: { ...fixtureProfile().equipment, dip_bars: {} },
    addedWeight: { [fixtureId('dips')]: { equipment: 'dip_belt', name: 'dip belt', unit: 'lbs', min: 5, step: 5 } }
  }

  /** Dips on the first day of each week, after a last session without added weight. */
  const climb = (belts: number[], bodyweight: GymProfile['bodyweight']) => {
    const rows = fixtureRows()
    rows.exercises.push({ _id: fixtureId('dips'), name: 'Dips' })
    rows.exerciseEquipment.push({ exercise_id: fixtureId('dips'), equipment_id: equipmentId('dip_bars') })
    rows.workouts.push(fixtureWorkout('dips', { date: '2026-11-23', sets: 2, reps: 10 }))
    const plan = validPlan()
    belts.forEach((amount, week) => {
      const dips: ProposedExercise = { exerciseId: 'dips', equipmentId: 'dip_belt', sets: 2, reps: 8, weight: { amount, unit: 'lbs' } }
      dayOf(plan, week, 0).exercises.push(dips)
    })
    return checkWith(weightsRiseGradually, { plan, profile: { ...profile, bodyweight: bodyweight ?? null }, rows })
  }

  test('it climbs by the total: bodyweight and belt', () => {
    // 180 lbs may rise 10% to 198, so 18 on the belt
    expect(climb([15, 30, 30, 45], { amount: 180, unit: 'lbs' })).toEqual([])
    expect(climb([25, 30, 30, 45], { amount: 180, unit: 'lbs' })).toEqual([{
      path: 'weeks[0].days[0].exercises[3].weight',
      message: 'Dips jumps from 0 to 25 lbs after the last session (no added weight); at most 18 lbs in week 1'
    }])
  })

  test('without a bodyweight, only from the first week with a belt', () => {
    expect(climb([25, 40, 40, 40], null)).toEqual([{
      path: 'weeks[1].days[0].exercises[3].weight', message: 'Dips jumps from 25 to 40 lbs after week 1; at most 30 lbs in week 2'
    }])
  })
})

describe('lighterWeeksAreLighter', () => {
  const setSets = (plan: ProposedPlan, week: number, sets: number): ProposedPlan => {
    for (const day of [0, 1, 2]) for (const item of dayOf(plan, week, day).exercises) item.sets = sets
    return plan
  }

  test('the taper has at most 70% of the sets of the build week before it', () => {
    expect(checkWith(lighterWeeksAreLighter, { plan: setSets(validPlan(), 2, 3) })).toEqual([{
      path: 'weeks[2]', message: "week 3 is a taper week: at most 18 sets (70% of week 2's 27); it has 27"
    }])
  })

  test('a lighter week has at most 60%', () => {
    expect(checkWith(lighterWeeksAreLighter, { plan: setSets(longPlan(), 3, 2), goal: longGoal })).toEqual([{
      path: 'weeks[3]', message: "week 4 is a lighter week: at most 16 sets (60% of week 3's 27); it has 18"
    }])
  })

  test('and no lift is heavier than in that build week', () => {
    const plan = longPlan()
    setWeight(plan, 3, BENCH, 175)
    expect(checkWith(lighterWeeksAreLighter, { plan, goal: longGoal })).toEqual([{
      path: 'weeks[3].days[0].exercises[0].weight', message: 'Barbell bench press is heavier than in week 3 (170 lbs); a lighter week keeps it there or below'
    }])
  })
})

test('the goal lift stays at one top weight for at most 2 build weeks in a row; a lighter week breaks the run', () => {
  const plan = longPlan()
  setWeight(plan, 0, BENCH, 170)
  expect(checkWith(goalLiftKeepsClimbing, { plan, goal: longGoal })).toEqual([{
    path: 'weeks[2].days[0].exercises[0].weight',
    message: '170 lbs is the top weight of the goal lift for 3 build weeks in a row (weeks 1, 2, 3); at most 2, so spread the climb over the weeks'
  }])
  setWeight(plan, 0, BENCH, 165)
  setWeight(plan, 4, BENCH, 170) // weeks 2, 3 and 5, with the lighter week 4 between
  expect(checkWith(goalLiftKeepsClimbing, { plan, goal: longGoal })).toEqual([])
})

describe('goalLiftDaysDiffer', () => {
  /** The valid plan with the same bench every day: Wednesday has 5 reps too. */
  const sameDays = (): ProposedPlan => {
    const plan = validPlan()
    for (const week of [0, 1, 2, 3]) itemOf(plan, week, 1, BENCH).reps = 5
    return plan
  }

  test("a build week's days aren't copies of each other; other weeks may repeat", () => {
    expect(checkWith(goalLiftDaysDiffer, { plan: sameDays() })).toEqual([
      { path: 'weeks[0]', message: 'the goal lift is the same on every day of week 1 (3x5@165lbs); make the days differ, e.g. one heavier and one lighter or with more reps' },
      { path: 'weeks[1]', message: 'the goal lift is the same on every day of week 2 (3x5@170lbs); make the days differ, e.g. one heavier and one lighter or with more reps' }
    ])
  })

  test('one day that differs is enough', () => {
    const plan = sameDays()
    for (const week of [0, 1]) itemOf(plan, week, 2, BENCH).sets = 2
    expect(checkWith(goalLiftDaysDiffer, { plan })).toEqual([])
  })

  test('a day can have the lift twice', () => {
    const plan = sameDays()
    for (const day of [0, 1, 2]) dayOf(plan, 0, day).exercises.push({ ...itemOf(plan, 0, day, BENCH), sets: 2, reps: 8 })
    expect(checkWith(goalLiftDaysDiffer, { plan })[0]?.message).toContain('week 1 (2x8@165lbs 3x5@165lbs)')
  })
})

test('the last week tests the goal: its weight for its reps', () => {
  const plan = validPlan()
  setWeight(plan, 3, BENCH, 170)
  expect(checkWith(lastWeekTestsGoal, { plan })).toEqual([{
    path: 'weeks[3]', message: 'the last week must test the goal: Barbell bench press for 5 reps at 175 lbs or more'
  }])
})

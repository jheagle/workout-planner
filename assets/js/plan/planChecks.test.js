import { buildPlanContext } from '#core/planner/buildPlanContext.ts'
import { checkPlan } from './planChecks.js'
import { equipmentId, fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, muscleId, validPlan } from '#core/planner/fixture.ts'

const contextFor = ({ goal = fixtureGoal(), profile = fixtureProfile() } = {}) =>
  buildPlanContext({ goal, profile, rows: fixtureRows(), today: fixtureToday() })

// The valid plan with one change made to it
const planWith = change => {
  const plan = validPlan()
  change(plan)
  return plan
}

const paths = errors => errors.map(error => error.path)

describe('checkPlan', () => {
  test('the valid plan passes', () => {
    expect(checkPlan(validPlan(), contextFor())).toEqual([])
  })

  test('at most the weekly sets per muscle, counting each muscle\'s share', () => {
    const plan = planWith(plan => plan.weeks[0].days.forEach(day => { day.exercises[2].sets = 8 }))
    const errors = checkPlan(plan, contextFor())
    expect(errors.find(error => /Latissimus/.test(error.message))).toEqual({
      path: 'weeks[0]', message: 'Latissimus Dorsi gets 24 weighted sets; at most 20 a week'
    })
  })

  test('no muscle worked hard on two days in a row, across weeks too', () => {
    const backToBack = planWith(plan => { plan.weeks[1].days[1].dayOfWeek = 2 })
    expect(checkPlan(backToBack, contextFor()).map(error => error.message)).toEqual(expect.arrayContaining([
      expect.stringMatching(/Quadriceps is worked hard .* two days in a row \(day 2\)/)
    ]))
    // Sunday then Monday
    const overTheWeekend = planWith(plan => { plan.weeks[0].days[2].dayOfWeek = 7 })
    expect(paths(checkPlan(overTheWeekend, contextFor()))).toContain('weeks[1]')
    // Triceps get 1.5 weighted sets a day from the bench: not a hard day
    expect(checkPlan(backToBack, contextFor()).some(error => /Triceps/.test(error.message))).toBe(false)
  })

  test('the top weight may rise at most 10% (or one step) a week, from the last session', () => {
    const jump = planWith(plan => plan.weeks[2].days.forEach(day => { day.exercises[0].weight.amount = 195 }))
    const errors = checkPlan(jump, contextFor())
    expect(errors[0]).toEqual({
      path: 'weeks[2].days[0].exercises[0].weight',
      message: 'Barbell bench press jumps from 170 to 195 lbs after week 2; at most 187 lbs in week 3'
    })
    const fromHistory = planWith(plan => plan.weeks[0].days.forEach(day => { day.exercises[0].weight.amount = 185 }))
    expect(checkPlan(fromHistory, contextFor())[0].message).toMatch(/jumps from 165 to 185 lbs after the last session; at most 181\.5/)
  })

  test('one step is always allowed, even above 10%', () => {
    const profile = { ...fixtureProfile(), equipment: { ...fixtureProfile().equipment, barbell: { unit: 'lbs', min: 45, step: 25 } } }
    const plan = planWith(plan => plan.weeks.forEach((week, index) => week.days.forEach(day => {
      day.exercises[0].weight.amount = [170, 170, 195, 195][index]
      day.exercises[1].weight.amount = 220
    })))
    const goal = { ...fixtureGoal(), weight: { amount: 170, unit: 'lbs' } }
    expect(checkPlan(plan, contextFor({ goal, profile }))).toEqual([])
  })

  test('the last week must test the goal', () => {
    const short = planWith(plan => plan.weeks[3].days.forEach(day => { day.exercises[0].weight.amount = 170 }))
    expect(checkPlan(short, contextFor())).toEqual([{
      path: 'weeks[3]', message: 'the last week must test the goal: Barbell bench press for 5 reps at 175 lbs or more'
    }])
  })

  test('the taper week has at most 70% of the sets of the build week before it', () => {
    const plan = planWith(plan => plan.weeks[2].days.forEach(day => day.exercises.forEach(item => { item.sets = 3 })))
    expect(checkPlan(plan, contextFor())).toEqual([{ path: 'weeks[2]', message: 'week 3 is a taper week: at most 18 sets (70% of week 2\'s 27); it has 27' }])
  })

  test('the weights may climb more slowly in a cut', () => {
    const profile = { ...fixtureProfile(), phases: [{ phase: 'cut', from: '2026-11-01' }] }
    // 165 to 170 is one step: allowed; 170 to 180 is above 5% and above one step
    const plan = planWith(plan => [2, 3].forEach(week => plan.weeks[week].days.forEach(day => { day.exercises[0].weight.amount = 180 })))
    const goal = { ...fixtureGoal(), weight: { amount: 160, unit: 'lbs' } }
    expect(checkPlan(plan, contextFor({ goal, profile }))[0]).toEqual({
      path: 'weeks[2].days[0].exercises[0].weight',
      message: 'Barbell bench press jumps from 170 to 180 lbs after week 2; at most 178.5 lbs in week 3'
    })
  })

  test('a plan with no weeks at all is an error, not a crash', () => {
    expect(paths(checkPlan({ summary: '', weeks: [] }, contextFor()))).toEqual(['weeks'])
    expect(checkPlan({ summary: '' }, contextFor())).toEqual([{ path: '', message: expect.stringContaining('the shape of a plan') }])
    expect(paths(checkPlan(null, contextFor()))).toEqual([''])
  })
})

describe('checkPlan with the profile\'s week', () => {
  const withProfile = changes => contextFor({ profile: { ...fixtureProfile(), ...changes } })

  test('every muscle group worked on enough days, except in the test week', () => {
    expect(checkPlan(validPlan(), withProfile({ minDaysPerMuscle: 2 }))).toEqual([])
    // Squats only on Monday in week 1, and nowhere in week 4 (the test week, not counted)
    const plan = planWith(plan => {
      plan.weeks[0].days[1].exercises.splice(1, 1)
      plan.weeks[0].days[2].exercises.splice(1, 1)
      plan.weeks[3].days.forEach(day => day.exercises.splice(1, 1))
    })
    expect(checkPlan(plan, withProfile({ minDaysPerMuscle: 2 }))).toEqual([{
      path: 'weeks[0]', message: 'Quadriceps is worked on 1 day; every muscle group needs 1+ weighted set on 2 days a week'
    }])
  })

  test('legs are rested for a run: not worked hard that day or the day before', () => {
    // A Tuesday run after Monday's 3 sets of squats; week 3 (the taper) has only 2
    const errors = checkPlan(validPlan(), withProfile({ otherTraining: [{ dayOfWeek: 2, activity: 'run' }] }))
    expect(paths(errors)).toEqual(['weeks[0]', 'weeks[1]', 'weeks[3]'])
    expect(errors[0].message).toBe('Quadriceps is worked hard on Monday (3 weighted sets), the day before the Tuesday run; keep it under 3 then')
    // A run on a training day counts that day; an activity with no muscles listed is ignored
    const sameDay = checkPlan(validPlan(), withProfile({ otherTraining: [{ dayOfWeek: 5, activity: 'run' }] }))
    expect(paths(sameDay)).toEqual(['weeks[0]', 'weeks[1]', 'weeks[3]'])
    expect(sameDay[0].message).toMatch(/on Friday \(3 weighted sets\), the same day the Friday run/)
    expect(checkPlan(validPlan(), withProfile({ otherTraining: [{ dayOfWeek: 2, activity: 'swim' }] }))).toEqual([])
  })
})

describe('checkPlan with lighter weeks', () => {
  const goal = { ...fixtureGoal(), weeks: 8 }
  const context = () => contextFor({ goal })
  // Week 4 is lighter, 7 the taper, 8 the test
  const longPlan = () => ({
    summary: 'Eight weeks with a lighter week 4.',
    weeks: [
      [165, 225, 3], [170, 230, 3], [170, 235, 3], [165, 230, 1],
      [175, 240, 3], [175, 245, 3], [175, 250, 2], [175, 250, 3]
    ].map(([bench, squat, sets], index) => ({
      week: index + 1,
      days: validPlan().weeks[0].days.map(day => ({
        dayOfWeek: day.dayOfWeek,
        exercises: day.exercises.map(item => ({
          ...item,
          sets,
          weight: item.weight && { ...item.weight, amount: item.exerciseId === 'bench' ? bench : squat }
        }))
      }))
    }))
  })
  const longPlanWith = change => {
    const plan = longPlan()
    change(plan)
    return plan
  }

  test('a plan that follows the schedule passes', () => {
    expect(context().schedule.map(week => week.kind)).toEqual(['build', 'build', 'build', 'lighter', 'build', 'build', 'taper', 'test'])
    expect(checkPlan(longPlan(), context())).toEqual([])
  })

  test('a lighter week has at most 60% of the sets', () => {
    const plan = longPlanWith(plan => plan.weeks[3].days.forEach(day => day.exercises.forEach(item => { item.sets = 2 })))
    expect(checkPlan(plan, context())).toEqual([{ path: 'weeks[3]', message: 'week 4 is a lighter week: at most 16 sets (60% of week 3\'s 27); it has 18' }])
  })

  test('a lighter week is no heavier than the build week before it', () => {
    const plan = longPlanWith(plan => plan.weeks[3].days.forEach(day => { day.exercises[0].weight.amount = 175 }))
    expect(checkPlan(plan, context())).toEqual(expect.arrayContaining([{
      path: 'weeks[3].days[0].exercises[0].weight',
      message: 'Barbell bench press is heavier than in week 3 (170 lbs); a lighter week keeps it there or below'
    }]))
  })

  test('after a lighter week the climb carries on from the build week before it', () => {
    // 135 in the lighter week; 175 in week 5 is a jump from 170 (week 3), not from 135
    const plan = longPlanWith(plan => plan.weeks[3].days.forEach(day => { day.exercises[0].weight.amount = 135 }))
    expect(checkPlan(plan, context())).toEqual([])
  })

  test('the goal lift stays at one top weight for at most 2 build weeks in a row; a lighter week breaks the run', () => {
    // 170 in weeks 1 to 3; weeks 5 and 6 at 175 are only two
    const plan = longPlanWith(plan => plan.weeks[0].days.forEach(day => { day.exercises[0].weight.amount = 170 }))
    expect(checkPlan(plan, context())).toEqual([{
      path: 'weeks[2].days[0].exercises[0].weight',
      message: '170 lbs is the top weight of the goal lift for 3 build weeks in a row (weeks 1, 2, 3); at most 2, so spread the climb over the weeks'
    }])
  })
})

describe('checkPlan on the goal lift\'s days', () => {
  test('days that are copies of each other in a build week are an error; the taper and test weeks may repeat', () => {
    // Wednesday back to 5 reps: the same 3x5 as Monday and Friday in the build weeks 1 and 2
    const plan = planWith(plan => plan.weeks.forEach(week => { week.days[1].exercises[0].reps = 5 }))
    expect(checkPlan(plan, contextFor())).toEqual([
      { path: 'weeks[0]', message: 'the goal lift is the same on every day of week 1 (3x5@165lbs); make the days differ, e.g. one heavier and one lighter or with more reps' },
      { path: 'weeks[1]', message: 'the goal lift is the same on every day of week 2 (3x5@170lbs); make the days differ, e.g. one heavier and one lighter or with more reps' }
    ])
  })

  test('one day that differs is enough', () => {
    const plan = planWith(plan => plan.weeks.forEach(week => { week.days[1].exercises[0].reps = 5; week.days[2].exercises[0].sets = 2 }))
    expect(checkPlan(plan, contextFor()).filter(error => /same on every day/.test(error.message))).toEqual([])
  })
})

describe('checkPlan with an assisted machine', () => {
  // The assisted pull-up machine: the weight is a counterweight, so less is harder. Last session: 60 lbs of help.
  const profile = () => ({
    ...fixtureProfile(),
    equipment: { ...fixtureProfile().equipment, assisted_machine: { unit: 'lbs', min: 10, step: 10, assisted: true } }
  })
  const rows = () => {
    const base = fixtureRows()
    return {
      ...base,
      exercises: [...base.exercises, { _id: 'assisted', name: 'Assisted pull-up' }],
      exerciseMuscle: [...base.exerciseMuscle, { exercise_id: 'assisted', muscle_id: muscleId('lats'), muscle_rank: 100 }],
      exerciseEquipment: [...base.exerciseEquipment, { exercise_id: 'assisted', equipment_id: equipmentId('assisted_machine') }],
      workouts: [...base.workouts, { exercise_id: 'assisted', date: '2026-11-23', sets: 2, reps: 8, weight: '60', unit: 'lbs' }]
    }
  }
  const context = (goal = fixtureGoal()) => buildPlanContext({ goal, profile: profile(), rows: rows(), today: fixtureToday() })
  // The valid plan with the assisted pull-up added to every day, at each week's counterweight
  const planWithAssisted = counterweights => {
    const plan = validPlan()
    plan.weeks.forEach((week, index) => week.days.forEach(day => day.exercises.push({
      exerciseId: 'assisted', equipmentId: 'assisted_machine', sets: day.exercises[0].sets, reps: 8, weight: { amount: counterweights[index], unit: 'lbs' }
    })))
    return plan
  }
  const assistedErrors = errors => errors.filter(error => /Assisted pull-up/.test(error.message))

  test('less help one step a week passes, and more help is always fine', () => {
    expect(checkPlan(planWithAssisted([50, 40, 40, 30]), context())).toEqual([])
    expect(checkPlan(planWithAssisted([70, 80, 70, 60]), context())).toEqual([])
  })

  test('the counterweight drops at most one step a week, from the last session', () => {
    // Like the climb of a lift, judged on each week's hardest set (the first one, when they tie)
    expect(assistedErrors(checkPlan(planWithAssisted([40, 30, 30, 20]), context()))).toEqual([{
      path: 'weeks[0].days[0].exercises[3].weight',
      message: 'Assisted pull-up drops from 60 to 40 lbs of counterweight after the last session; at most one step (10) less a week, so 50 lbs or more'
    }])
  })

  test('the hardest set of a week is the one with the least help', () => {
    const plan = planWithAssisted([50, 40, 40, 30])
    plan.weeks[1].days[0].exercises[3].weight.amount = 30 // two steps below week 1's 50
    expect(paths(assistedErrors(checkPlan(plan, context())))).toEqual(['weeks[1].days[0].exercises[3].weight'])
  })

  test('a lighter week keeps the help at the build week\'s or more', () => {
    const goal = { ...fixtureGoal(), weeks: 8 }
    const plan = {
      summary: 'Eight weeks with a lighter week 4.',
      weeks: [60, 50, 40, 30, 30, 20, 20, 10].map((counterweight, index) => ({
        week: index + 1,
        days: [{ dayOfWeek: 1, exercises: [{ exerciseId: 'assisted', equipmentId: 'assisted_machine', sets: 1, reps: 8, weight: { amount: counterweight, unit: 'lbs' } }] }]
      }))
    }
    expect(assistedErrors(checkPlan(plan, context(goal)))).toEqual([{
      path: 'weeks[3].days[0].exercises[0].weight',
      message: 'Assisted pull-up is harder (less counterweight) than in week 3 (40 lbs); a lighter week keeps it there or above'
    }])
  })

  test('with no last session, it starts from its starting point (bodyweight and the rep max)', () => {
    // 2 pull-ups at 180 lbs: 8 reps need about 28 lbs of help, so 30
    const starting = { ...profile(), repMaxes: { pullup: 2 }, assistedVersions: { assisted: 'pullup' } }
    const fresh = { ...rows(), workouts: fixtureRows().workouts, bodyWeights: [{ date: '2026-11-01', weight: '180', unit: 'lbs' }] }
    const freshContext = buildPlanContext({ goal: fixtureGoal(), profile: starting, rows: fresh, today: fixtureToday() })
    expect(freshContext.exercises.find(exercise => exercise.id === 'assisted').startingPoint).toEqual({ reps: 8, weight: { amount: 30, unit: 'lbs' } })
    expect(assistedErrors(checkPlan(planWithAssisted([20, 10, 10, 10]), freshContext))).toEqual([])
    expect(assistedErrors(checkPlan(planWithAssisted([10, 10, 10, 10]), freshContext))).toEqual([{
      path: 'weeks[0].days[0].exercises[3].weight',
      message: 'Assisted pull-up drops from 30 to 10 lbs of counterweight after its starting point; at most one step (10) less a week, so 20 lbs or more'
    }])
  })
})

describe('checkPlan with added weight (a dip belt)', () => {
  const belt = { equipment: 'dip_belt', name: 'dip belt', unit: 'lbs', min: 5, step: 5 }
  const profile = { ...fixtureProfile(), equipment: { ...fixtureProfile().equipment, dip_bars: {} }, addedWeight: { dips: belt } }
  const rows = (lastWeight, bodyWeights = [{ date: '2026-11-01', weight: '180', unit: 'lbs' }]) => {
    const base = fixtureRows()
    return {
      ...base,
      exercises: [...base.exercises, { _id: 'dips', name: 'Dips' }],
      exerciseEquipment: [...base.exerciseEquipment, { exercise_id: 'dips', equipment_id: equipmentId('dip_bars') }],
      workouts: [...base.workouts, { exercise_id: 'dips', date: '2026-11-23', sets: 2, reps: 10, ...(lastWeight ? { weight: String(lastWeight), unit: 'lbs' } : {}) }],
      bodyWeights
    }
  }
  const context = (...args) => buildPlanContext({ goal: fixtureGoal(), profile, rows: rows(...args), today: fixtureToday() })
  // The valid plan with dips on one day a week: bodyweight (null) or the belt's weight
  const planWithDips = weights => {
    const plan = validPlan()
    plan.weeks.forEach((week, index) => week.days[0].exercises.push({
      exerciseId: 'dips', equipmentId: weights[index] === null ? null : 'dip_belt', sets: 2, reps: 8, weight: weights[index] === null ? null : { amount: weights[index], unit: 'lbs' }
    }))
    return plan
  }
  const dipErrors = errors => errors.filter(error => error.path.endsWith('exercises[3].weight') || error.path.endsWith('exercises[3].equipmentId'))

  test('the belt climbs by the total: bodyweight plus the belt', () => {
    // From bodyweight only: 180 lbs may rise to 198 in a maintain week (10%), so up to 18 lbs on the belt
    expect(dipErrors(checkPlan(planWithDips([15, 30, 30, 45]), context(null)))).toEqual([])
    expect(dipErrors(checkPlan(planWithDips([25, 30, 30, 45]), context(null)))).toEqual([{
      path: 'weeks[0].days[0].exercises[3].weight',
      message: 'Dips jumps from 0 to 25 lbs after the last session (no added weight); at most 18 lbs in week 1'
    }])
  })
})

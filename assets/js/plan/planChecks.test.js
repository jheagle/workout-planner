import { buildPlanContext } from '#core/planner/buildPlanContext.ts'
import { checkGoal, checkPlan, formatErrors } from './planChecks.js'
import { equipmentId, fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, muscleId } from '#core/planner/fixture.ts'
import { validPlan } from './planFixture.js'

const contextFor = ({ goal = fixtureGoal(), profile = fixtureProfile() } = {}) =>
  buildPlanContext({ goal, profile, rows: fixtureRows(), today: fixtureToday() })

// The valid plan with one change made to it
const planWith = change => {
  const plan = validPlan()
  change(plan)
  return plan
}

const paths = errors => errors.map(error => error.path)

describe('checkGoal', () => {
  test('a realistic goal on an exercise the gym allows passes', () => {
    expect(checkGoal(fixtureGoal(), contextFor())).toEqual([])
  })

  test('rejects an exercise the gym can\'t do, and weeks, reps or weight out of range', () => {
    const goal = { exerciseId: 'treadmill-sprint', weight: { amount: 0, unit: 'stone' }, reps: 25, weeks: 2 }
    expect(paths(checkGoal(goal, contextFor({ goal })))).toEqual(['goal.exerciseId', 'goal.weeks', 'goal.reps', 'goal.weight'])
  })

  test('rejects a goal too far above the estimated max for its weeks', () => {
    // 225 x 5 needs about 262; 192.5 now, 4 weeks reach about 208
    const goal = { ...fixtureGoal(), weight: { amount: 225, unit: 'lbs' } }
    const errors = checkGoal(goal, contextFor({ goal }))
    expect(paths(errors)).toEqual(['goal'])
    expect(errors[0].message).toMatch(/about 262\.5 lbs.*192\.5.*about 207\.9/)
  })

  test('pace depends on the phase: a cut climbs slowly', () => {
    const profile = { ...fixtureProfile(), phases: [{ phase: 'cut', from: '2026-11-01' }] }
    const errors = checkGoal(fixtureGoal(), contextFor({ profile }))
    expect(errors[0].message).toMatch(/4 weeks \(all cut\) can realistically reach about 196\.4/)
    // 180 x 5 needs about 210: out of reach in maintain (about 207.9), in reach in a bulk (about 211.8)
    const goal = { ...fixtureGoal(), weight: { amount: 180, unit: 'lbs' } }
    expect(paths(checkGoal(goal, contextFor({ goal })))).toEqual(['goal'])
    const bulk = { ...fixtureProfile(), phases: [{ phase: 'bulk', from: '2026-11-01' }] }
    expect(checkGoal(goal, contextFor({ goal, profile: bulk }))).toEqual([])
  })

  test('a goal with no history to estimate from is not judged on pace', () => {
    const goal = { exerciseId: 'pullup', weight: { amount: 25, unit: 'lbs' }, reps: 8, weeks: 6 }
    expect(checkGoal(goal, contextFor({ goal }))).toEqual([])
  })
})

describe('checkPlan', () => {
  test('the valid plan passes', () => {
    expect(checkPlan(validPlan(), contextFor())).toEqual([])
  })

  test('the number of weeks must match the goal, numbered from 1', () => {
    expect(paths(checkPlan(planWith(plan => plan.weeks.pop()), contextFor()))).toEqual(['weeks'])
    expect(paths(checkPlan(planWith(plan => { plan.weeks[1].week = 5 }), contextFor()))).toEqual(['weeks[1].week'])
  })

  test('no more training days than the profile allows, each on its own weekday', () => {
    const tooMany = planWith(plan => plan.weeks[0].days.push({ ...plan.weeks[0].days[0], dayOfWeek: 7 }))
    expect(paths(checkPlan(tooMany, contextFor()))).toContain('weeks[0].days')
    const twice = planWith(plan => { plan.weeks[0].days[1].dayOfWeek = 1 })
    expect(paths(checkPlan(twice, contextFor()))).toContain('weeks[0].days[1].dayOfWeek')
    const sunday8 = planWith(plan => { plan.weeks[0].days[2].dayOfWeek = 8 })
    expect(paths(checkPlan(sunday8, contextFor()))).toContain('weeks[0].days[2].dayOfWeek')
  })

  test('only exercises from the context (no-gos are left out of it)', () => {
    const unknown = planWith(plan => { plan.weeks[0].days[0].exercises[2].exerciseId = 'treadmill-sprint' })
    expect(paths(checkPlan(unknown, contextFor()))).toEqual(['weeks[0].days[0].exercises[2].exerciseId'])
  })

  test('sets and reps in range', () => {
    const plan = planWith(plan => {
      plan.weeks[0].days[0].exercises[2].sets = 0
      plan.weeks[0].days[0].exercises[2].reps = 2.5
    })
    expect(paths(checkPlan(plan, contextFor()))).toEqual(['weeks[0].days[0].exercises[2].sets', 'weeks[0].days[0].exercises[2].reps'])
  })

  test('a weight the equipment can\'t make names the nearest it can', () => {
    const plan = planWith(plan => { plan.weeks[0].days[0].exercises[0].weight.amount = 167.5 })
    const errors = checkPlan(plan, contextFor())
    expect(paths(errors)).toEqual(['weeks[0].days[0].exercises[0].weight'])
    expect(errors[0].message).toMatch(/can't make 167\.5 lbs.*steps of 5.*nearest is 170 lbs/)
  })

  test('a weight in the wrong unit is an error, even when it converts close', () => {
    const plan = planWith(plan => { plan.weeks[0].days[0].exercises[1].weight = { amount: 102.5, unit: 'kg' } })
    expect(paths(checkPlan(plan, contextFor()))).toEqual(['weeks[0].days[0].exercises[1].weight'])
  })

  test('loaded exercises need their equipment and a weight; bodyweight ones take neither', () => {
    const plan = planWith(plan => {
      plan.weeks[0].days[0].exercises[0].weight = null
      plan.weeks[0].days[0].exercises[0].equipmentId = 'bench'
      plan.weeks[0].days[0].exercises[2].weight = { amount: 10, unit: 'lbs' }
    })
    expect(paths(checkPlan(plan, contextFor()))).toEqual([
      'weeks[0].days[0].exercises[0].equipmentId',
      'weeks[0].days[0].exercises[0].weight',
      'weeks[0].days[0].exercises[2].weight'
    ])
  })

  test('a session must fit its time', () => {
    const profile = { ...fixtureProfile(), sessionMinutes: 30 }
    // 9 sets: 10 + 22.5 minutes (the taper week's 6 sets fit)
    const errors = checkPlan(validPlan(), contextFor({ profile }))
    expect(errors).toHaveLength(9)
    expect(errors[0]).toEqual({ path: 'weeks[0].days[0].exercises', message: '9 sets take about 32.5 minutes; the session is 30' })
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

  test('must-include exercises appear every week', () => {
    const profile = { ...fixtureProfile(), mustInclude: ['pullup'] }
    const plan = planWith(plan => plan.weeks[2].days.forEach(day => day.exercises.pop()))
    expect(checkPlan(plan, contextFor({ profile }))).toEqual([{ path: 'weeks[2].days', message: 'must include Pull-up every week' }])
  })

  test('a plan with no weeks at all is an error, not a crash', () => {
    expect(paths(checkPlan({ summary: '' }, contextFor()))).toEqual(['weeks'])
    expect(paths(checkPlan(null, contextFor()))).toEqual(['weeks'])
  })
})

describe('checkPlan with the profile\'s week', () => {
  const withProfile = changes => contextFor({ profile: { ...fixtureProfile(), ...changes } })

  test('only on the training days, when the profile names them', () => {
    const errors = checkPlan(validPlan(), withProfile({ trainingDays: [1, 3] }))
    expect(paths(errors)).toEqual([0, 1, 2, 3].map(week => `weeks[${week}].days[2].dayOfWeek`))
    expect(errors[0].message).toBe('Friday isn\'t a training day; train on Monday and Wednesday')
  })

  test('every session starts with the first exercise', () => {
    const errors = checkPlan(validPlan(), withProfile({ firstExercise: 'pullup' }))
    expect(errors).toHaveLength(12)
    expect(errors[0]).toEqual({ path: 'weeks[0].days[0].exercises[0]', message: 'every session starts with Pull-up' })
    const pullUpsFirst = planWith(plan => plan.weeks.forEach(week => week.days.forEach(day => day.exercises.unshift(day.exercises.pop()))))
    expect(checkPlan(pullUpsFirst, withProfile({ firstExercise: 'pullup' }))).toEqual([])
  })

  test('the sets per exercise can be narrowed by the profile', () => {
    const errors = checkPlan(validPlan(), withProfile({ setsPerExercise: { min: 1, max: 2 } }))
    expect(errors[0]).toEqual({ path: 'weeks[0].days[0].exercises[0].sets', message: 'must be a whole number from 1 to 2' })
    expect(errors.some(error => error.path.startsWith('weeks[2]'))).toBe(false) // the taper week has 2 sets
  })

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

  test('bodyweight reps stay within the person\'s max: 85% of it a set with 2+ sets', () => {
    // The fixture plans pull-ups 3 x 8 (2 x 8 in the taper): a max of 10 allows 8 a set, a max of 9 only 7
    expect(checkPlan(validPlan(), withProfile({ repMaxes: { pullup: 10 } }))).toEqual([])
    const errors = checkPlan(validPlan(), withProfile({ repMaxes: { pullup: 9 } }))
    expect(errors).toHaveLength(12)
    expect(errors[0]).toEqual({
      path: 'weeks[0].days[0].exercises[2].reps',
      message: '3 x 8 Pull-up is more than the person can do (max 9 in one set); at most 7 a set with 3 sets'
    })
    // One set may go to the max, not past it
    const repErrors = plan => checkPlan(plan, withProfile({ repMaxes: { pullup: 9 } })).filter(error => error.path === 'weeks[0].days[0].exercises[2].reps')
    const oneSet = reps => planWith(plan => Object.assign(plan.weeks[0].days[0].exercises[2], { sets: 1, reps }))
    expect(repErrors(oneSet(9))).toEqual([])
    expect(repErrors(oneSet(10))[0].message).toBe('10 Pull-up is more than the person\'s max of 9')
  })

  test('a machine of its own sets the weights, and the error names it', () => {
    const machines = { bench: { equipment: 'barbell', name: 'bench station', unit: 'lbs', min: 45, step: 10 } }
    const errors = checkPlan(validPlan(), withProfile({ machines }))
    expect(errors).toContainEqual({
      path: 'weeks[1].days[0].exercises[0].weight',
      message: 'the bench station can\'t make 170 lbs (lbs, from 45 in steps of 10); nearest is 175 lbs'
    })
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
  test('the goal lift comes first in its session; nothing before it', () => {
    // Squat before bench on Monday of week 1
    const plan = planWith(plan => { plan.weeks[0].days[0].exercises.reverse() })
    expect(checkPlan(plan, contextFor()).filter(error => /comes first/.test(error.message))).toEqual([
      { path: 'weeks[0].days[0].exercises[2]', message: 'Barbell bench press (the goal lift) comes first in its session; nothing before it tires the same muscles' }
    ])
  })

  test('the profile\'s first exercise is a warm-up: it may come before the goal lift, nothing else may', () => {
    const profile = { ...fixtureProfile(), firstExercise: 'pullup' }
    const pullUpsFirst = planWith(plan => plan.weeks.forEach(week => week.days.forEach(day => day.exercises.unshift(day.exercises.pop()))))
    expect(checkPlan(pullUpsFirst, contextFor({ profile }))).toEqual([])
    // Pull-ups, squat, then bench: the squat is the problem
    const squatBetween = planWith(plan => plan.weeks.forEach(week => week.days.forEach(day => {
      const [bench, squat, pullup] = day.exercises
      day.exercises = [pullup, squat, bench]
    })))
    const errors = checkPlan(squatBetween, contextFor({ profile })).filter(error => /comes first/.test(error.message))
    expect(errors).toHaveLength(12)
    expect(errors[0].message).toBe('Barbell bench press (the goal lift) comes first in its session, after Pull-up only; nothing before it tires the same muscles')
  })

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

  test('assisted work stops at the rep ceiling: past it, less help instead of more reps', () => {
    const plan = planWithAssisted([50, 40, 40, 30])
    plan.weeks[2].days[0].exercises[3].reps = 12 // at the ceiling: fine
    plan.weeks[3].days[0].exercises[3].reps = 13
    expect(assistedErrors(checkPlan(plan, context()))).toEqual([{
      path: 'weeks[3].days[0].exercises[3].reps',
      message: '13 reps of Assisted pull-up is past the 12-rep ceiling for assisted work; take a step of counterweight away instead of adding reps'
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

  test('no one-rep max from a counterweight, and no goal on an assisted machine', () => {
    const goal = { exerciseId: 'assisted', weight: { amount: 20, unit: 'lbs' }, reps: 8, weeks: 6 }
    const assisted = context(goal).exercises.find(exercise => exercise.id === 'assisted')
    expect(assisted.estimatedMax).toBeNull()
    expect(checkGoal(goal, context(goal))).toEqual([{
      path: 'goal.exerciseId',
      message: 'Assisted pull-up is assisted (less weight is harder); a goal is a lift that adds weight'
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

  test('dips go at bodyweight or with a weight the belt can make', () => {
    expect(checkPlan(planWithDips([45, 50, 50, null]), context(45))).toEqual([])
    expect(dipErrors(checkPlan(planWithDips([47, 50, 50, 50]), context(45)))).toEqual([{
      path: 'weeks[0].days[0].exercises[3].weight', message: 'the dip belt can\'t make 47 lbs (lbs, from 5 in steps of 5); nearest is 45 lbs'
    }])
    const plan = planWithDips([45, 50, 50, 50])
    plan.weeks[1].days[0].exercises[3].equipmentId = null
    expect(paths(dipErrors(checkPlan(plan, context(45))))).toEqual(['weeks[1].days[0].exercises[3].equipmentId'])
  })

  test('the belt climbs by the total: bodyweight plus the belt', () => {
    // From bodyweight only: 180 lbs may rise to 198 in a maintain week (10%), so up to 18 lbs on the belt
    expect(dipErrors(checkPlan(planWithDips([15, 30, 30, 45]), context(null)))).toEqual([])
    expect(dipErrors(checkPlan(planWithDips([25, 30, 30, 45]), context(null)))).toEqual([{
      path: 'weeks[0].days[0].exercises[3].weight',
      message: 'Dips jumps from 0 to 25 lbs after the last session (no added weight); at most 18 lbs in week 1'
    }])
  })
})

describe('formatErrors', () => {
  test('one line each, the field first', () => {
    expect(formatErrors([{ path: 'weeks[0]', message: 'too much' }, { path: '', message: 'empty' }])).toBe('- weeks[0]: too much\n- plan: empty')
  })
})

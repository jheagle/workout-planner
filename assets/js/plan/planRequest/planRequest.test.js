import { generatePlan } from '../generatePlan.js'
import { buildPlanContext } from '../planContext.js'
import { equipmentId, fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, muscleId, validPlan } from '../planFixture.js'
import { fakePlanModel } from '../planModel.js'
import { planRequest } from './planRequest.js'

/**
 * Every field a plan request may have. Adding one means it leaves the person's device for the model provider: check it
 * against D6 in tm doc WP/security-design first, and the privacy policy after.
 */
const ALLOWED_FIELDS = [
  'bodyweight.amount', 'bodyweight.unit',
  'exercises[].addedEquipment',
  'exercises[].addedLoad.max', 'exercises[].addedLoad.min', 'exercises[].addedLoad.step', 'exercises[].addedLoad.unit',
  'exercises[].equipment[]',
  'exercises[].estimatedMax', 'exercises[].estimatedMax.amount', 'exercises[].estimatedMax.unit',
  'exercises[].id',
  'exercises[].last', 'exercises[].last.reps', 'exercises[].last.sets', 'exercises[].last.weeksAgo',
  'exercises[].last.weight', 'exercises[].last.weight.amount', 'exercises[].last.weight.unit',
  'exercises[].load', 'exercises[].load.assisted', 'exercises[].load.max', 'exercises[].load.min', 'exercises[].load.step', 'exercises[].load.unit',
  'exercises[].loadedEquipment',
  'exercises[].muscles[].groupId', 'exercises[].muscles[].muscleId', 'exercises[].muscles[].name', 'exercises[].muscles[].share',
  'exercises[].name',
  'exercises[].startingPoint.reps', 'exercises[].startingPoint.weight.amount', 'exercises[].startingPoint.weight.unit',
  'goal.estimatedMax.amount', 'goal.estimatedMax.unit', 'goal.exerciseId', 'goal.name', 'goal.reps',
  'goal.targetMax.amount', 'goal.targetMax.unit', 'goal.weeks', 'goal.weight.amount', 'goal.weight.unit',
  'musclePriority[].muscleId', 'musclePriority[].name', 'musclePriority[].needsPriority', 'musclePriority[].weeklySets', 'musclePriority[].weeksSinceLastWorked',
  'profile.daysPerWeek', 'profile.firstExercise', 'profile.minDaysPerMuscle', 'profile.mustInclude[]',
  'profile.otherTraining[].activity', 'profile.otherTraining[].dayOfWeek', 'profile.prefer[]', 'profile.repMaxes.pullup',
  'profile.sessionMinutes', 'profile.setsPerExercise.max', 'profile.setsPerExercise.min', 'profile.style', 'profile.trainingDays[]', 'profile.unit',
  'schedule[].kind', 'schedule[].maxRisePercent', 'schedule[].week'
].sort()

const fieldsOf = (value, path = '') => {
  if (Array.isArray(value)) return value.flatMap(item => fieldsOf(item, `${path}[]`))
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, item]) => fieldsOf(item, path ? `${path}.${key}` : key))
  return [path]
}

// A person who filled in everything, with PRIVATE in every text and every field that must stay on their device
const everything = () => {
  const rows = fixtureRows()
  const note = 'PRIVATE'
  rows.exercises.push(
    { _id: 'assisted-pullup', name: 'Assisted pull-up' },
    { _id: 'mine', name: 'PRIVATE knee rehab press', custom: true, description: note },
    { _id: 'no-go', name: 'PRIVATE no-go' }
  )
  rows.exerciseMuscle.push({ exercise_id: 'mine', muscle_id: muscleId('quads'), muscle_rank: 100 }, { exercise_id: 'assisted-pullup', muscle_id: muscleId('lats'), muscle_rank: 100 })
  rows.exerciseEquipment.push({ exercise_id: 'mine', equipment_id: equipmentId('machine') }, { exercise_id: 'assisted-pullup', equipment_id: equipmentId('assisted_machine') })
  rows.workouts = rows.workouts.map(workout => ({ ...workout, note }))
  rows.bodyWeights = [{ date: '2026-11-20', weight: '180', unit: 'lbs', note }]
  const base = fixtureProfile()
  const profile = {
    ...base,
    name: note,
    email: note,
    notes: note,
    cycle: { start: '2026-11-01', note },
    height: { amount: 177.77, unit: 'cm' },
    bodyweight: { amount: 190, unit: 'lbs', note },
    style: ['full-body'],
    trainingDays: [1, 3, 5],
    setsPerExercise: { min: 1, max: 5, note },
    minDaysPerMuscle: 2,
    firstExercise: 'pullup',
    otherTraining: [{ dayOfWeek: 6, activity: 'run', note }, { dayOfWeek: 2, activity: 'PRIVATE physio' }],
    equipment: {
      ...base.equipment,
      barbell: { ...base.equipment.barbell, note },
      machine: { unit: 'lbs', min: 10, step: 10, max: 200, note },
      assisted_machine: { unit: 'lbs', min: 10, step: 10, max: 180, assisted: true }
    },
    machines: { mine: { equipment: 'machine', name: 'PRIVATE clinic machine', unit: 'lbs', min: 10, step: 10, max: 200, addOns: [5], note } },
    repMaxes: { pullup: 12, 'no-go': 3 },
    addedWeight: { pullup: { equipment: 'dip_belt', name: 'PRIVATE belt', unit: 'lbs', min: 5, step: 5, max: 100, note } },
    assistedVersions: { 'assisted-pullup': 'pullup' },
    mustInclude: ['pullup', 'no-go'],
    prefer: ['squat', 'no-go'],
    avoid: ['no-go'],
    deloadEvery: 4,
    phases: [{ phase: 'cut', from: '2026-11-01', to: '2027-03-01', note }]
  }
  return { goal: { ...fixtureGoal(), startDate: '2026-11-30', note }, profile, rows, today: fixtureToday() }
}

const contextOf = input => ({ ...buildPlanContext(input), note: 'PRIVATE' })
const sent = context => JSON.parse(JSON.stringify(planRequest(context)))

describe('planRequest', () => {
  test('has the allowed fields and no others, for a person who filled in everything', () => {
    expect([...new Set(fieldsOf(sent(contextOf(everything()))))].sort()).toEqual(ALLOWED_FIELDS)
  })

  test('nothing private, no date, no height, no no-go, and no cut or bulk', () => {
    const text = JSON.stringify(planRequest(contextOf(everything())))
    expect(text).not.toContain('PRIVATE')
    expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}/)
    expect(text).not.toContain('177')
    expect(text).not.toContain('no-go')
    expect(text).not.toMatch(/"cut"|"bulk"|phase/)
  })

  test('what the model does get: weeks instead of dates, a label for a person\'s own exercise, how fast weights may rise', () => {
    const request = sent(contextOf(everything()))
    expect(request.exercises.find(({ id }) => id === 'bench').last).toEqual({ weeksAgo: 0, sets: 3, reps: 5, weight: { amount: 165, unit: 'lbs' } })
    expect(request.exercises.find(({ id }) => id === 'mine')).toMatchObject({ name: 'custom exercise 1', muscles: [{ name: 'Quadriceps' }], load: { min: 10, step: 10, max: 200 } })
    expect(request.schedule).toEqual([
      { week: 1, kind: 'build', maxRisePercent: 5 }, { week: 2, kind: 'build', maxRisePercent: 5 },
      { week: 3, kind: 'taper', maxRisePercent: 5 }, { week: 4, kind: 'test', maxRisePercent: 5 }
    ])
    expect(request.profile).toMatchObject({ style: 'Full body every session.', mustInclude: ['pullup'], prefer: ['squat'], otherTraining: [{ dayOfWeek: 6, activity: 'run' }] })
  })

  test('a goal on the person\'s own exercise is labelled too', () => {
    const input = everything()
    const request = sent(contextOf({ ...input, goal: { ...input.goal, exerciseId: 'mine' } }))
    expect(request.goal.name).toBe('custom exercise 1')
  })

  test('a last session some weeks back, and a person with little filled in', () => {
    const input = { goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: new Date(2026, 11, 16) }
    const request = sent(contextOf(input))
    expect(request.exercises.find(({ id }) => id === 'bench').last.weeksAgo).toBe(3)
    expect(request.bodyweight).toBe(null)
    expect(request.profile.style).toBe('')
  })
})

test('neither the first request nor the fix round says anything private; the person still sees real names', async () => {
  // The person's own exercise on its named machine, at a weight it can't make and far too heavy
  const plan = validPlan()
  plan.weeks[0].days[0].exercises.push({ exerciseId: 'mine', equipmentId: 'machine', sets: 1, reps: 5, weight: null })
  plan.weeks[1].days[0].exercises.push({ exerciseId: 'mine', equipmentId: 'machine', sets: 1, reps: 5, weight: { amount: 55, unit: 'lbs' } })
  plan.weeks[2].days[0].exercises[0].weight.amount = 300
  const model = fakePlanModel([plan, plan])
  // A goal near today's max: 175 x 5 in 4 weeks is refused in a cut, before any request
  const input = everything()
  const result = await generatePlan({ ...input, goal: { ...input.goal, weight: { amount: 165, unit: 'lbs' } }, model })
  expect(model.requests).toHaveLength(2)
  for (const { system, messages } of model.requests) {
    const text = JSON.stringify({ system, messages })
    expect(text).not.toContain('PRIVATE')
    expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}/)
    expect(text).not.toMatch(/\bcut\b|bulk/)
  }
  const fix = model.requests[1].messages[2].content
  expect(fix).toContain('custom exercise 1 needs a weight on the machine')
  expect(fix).toContain('the machine can\'t make 55 lbs')
  expect(result.errors.map(({ message }) => message).join('\n')).toContain('PRIVATE knee rehab press needs a weight on the PRIVATE clinic machine')
})

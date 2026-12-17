import { assistedStart, buildPlanContext, currentBodyweight, estimateMax } from './planContext.js'
import { equipmentId, fixtureGoal, fixtureProfile, fixtureRows, fixtureToday } from './planFixture.js'

const build = (overrides = {}) => buildPlanContext({
  goal: fixtureGoal(),
  profile: fixtureProfile(),
  rows: fixtureRows(),
  today: fixtureToday(),
  ...overrides
})

describe('estimateMax', () => {
  test('Epley: weight x (1 + reps / 30); one rep is the weight', () => {
    expect(estimateMax(150, 10)).toBe(200)
    expect(estimateMax(200, 1)).toBe(200)
  })
})

describe('buildPlanContext', () => {
  test('keeps only exercises the gym has all the equipment for, by name', () => {
    expect(build().exercises.map(exercise => exercise.id)).toEqual(['bench', 'squat', 'pullup'])
  })

  test('leaves out the no-go exercises', () => {
    const profile = { ...fixtureProfile(), avoid: ['squat'] }
    expect(build({ profile }).exercises.map(exercise => exercise.id)).toEqual(['bench', 'pullup'])
  })

  test('names the loaded equipment, or null for bodyweight', () => {
    const { exercises } = build()
    expect(exercises.find(exercise => exercise.id === 'bench')).toMatchObject({ equipment: ['barbell', 'bench'], loadedEquipment: 'barbell' })
    expect(exercises.find(exercise => exercise.id === 'pullup')).toMatchObject({ equipment: ['pull_up_bar'], loadedEquipment: null })
  })

  test('an exercise\'s load is its own machine when the profile has one, else its equipment\'s', () => {
    const machine = { equipment: 'barbell', name: 'bench station', unit: 'lbs', min: 45, step: 10 }
    const { exercises } = build({ profile: { ...fixtureProfile(), machines: { bench: machine } } })
    expect(exercises.find(exercise => exercise.id === 'bench')).toMatchObject({ loadedEquipment: 'barbell', load: { name: 'bench station', step: 10 } })
    expect(exercises.find(exercise => exercise.id === 'squat').load).toEqual({ unit: 'lbs', min: 45, step: 5 })
    expect(exercises.find(exercise => exercise.id === 'pullup').load).toBeNull()
  })

  test('lists muscles by share, regions under their muscle\'s name', () => {
    const bench = build().exercises.find(exercise => exercise.id === 'bench')
    expect(bench.muscles).toEqual([
      { muscleId: 'chest_mid_lower', groupId: 'chest', name: 'Pectorals: Mid and lower chest', share: 100 },
      { muscleId: 'triceps', groupId: 'triceps', name: 'Triceps', share: 50 }
    ])
  })

  test('the last session and estimated max ignore workouts after today', () => {
    const bench = build().exercises.find(exercise => exercise.id === 'bench')
    expect(bench.last).toEqual({ date: '2026-11-23', sets: 3, reps: 5, weight: { amount: 165, unit: 'lbs' } })
    // 165 x (1 + 5/30) = 192.5
    expect(bench.estimatedMax).toEqual({ amount: 192.5, unit: 'lbs' })
  })

  test('estimated maxes are in the profile\'s unit', () => {
    const squat = build().exercises.find(exercise => exercise.id === 'squat')
    // 100 kg = 220.46 lbs, x (1 + 8/30)
    expect(squat.estimatedMax).toEqual({ amount: 279.3, unit: 'lbs' })
    expect(build().exercises.find(exercise => exercise.id === 'pullup').estimatedMax).toBeNull()
  })

  test('the goal carries its exercise, the max now and the max it needs', () => {
    expect(build().goal).toMatchObject({
      exerciseId: 'bench',
      name: 'Barbell bench press',
      estimatedMax: { amount: 192.5, unit: 'lbs' },
      targetMax: { amount: 204.2, unit: 'lbs' }
    })
  })

  test('includes muscle priority for every muscle the plan can target', () => {
    const { musclePriority } = build()
    expect(musclePriority.map(row => row.name)).toEqual(expect.arrayContaining(['Pectorals: Mid and lower chest', 'Quadriceps', 'Latissimus Dorsi', 'Triceps']))
    // a parent with regions is ranked by its regions
    expect(musclePriority.map(row => row.name)).not.toContain('Pectorals')
    musclePriority.forEach(row => expect(typeof row.muscleId).toBe('string'))
  })
})

describe('currentBodyweight', () => {
  const profile = { ...fixtureProfile(), unit: 'lbs', bodyweight: null }
  const rows = [
    { date: '2026-11-20', weight: '74', unit: 'kg' },
    { date: '2026-11-23', weight: '74.3', unit: 'kg' },
    { date: '2026-12-01', weight: '170', unit: 'lbs' }
  ]

  test('the last entry on or before the day, in the profile\'s unit, with its date', () => {
    expect(currentBodyweight(rows, profile, '2026-11-30')).toEqual({ amount: 163.8, unit: 'lbs', date: '2026-11-23' })
    expect(currentBodyweight(rows, profile, '2026-12-01')).toEqual({ amount: 170, unit: 'lbs', date: '2026-12-01' })
  })

  test('without entries, the profile\'s bodyweight (no date), or null', () => {
    expect(currentBodyweight([], profile, '2026-12-01')).toBeNull()
    expect(currentBodyweight(undefined, { ...profile, bodyweight: { amount: 165, unit: 'lbs' } }, '2026-12-01'))
      .toEqual({ amount: 165, unit: 'lbs', date: null })
  })

  test('goes into the context', () => {
    expect(build({ rows: { ...fixtureRows(), bodyWeights: rows }, today: new Date(2026, 10, 30) }).bodyweight)
      .toEqual({ amount: 163.8, unit: 'lbs', date: '2026-11-23' })
  })
})

describe('assistedStart', () => {
  const machine = { unit: 'lbs', min: 10, step: 10, max: 180, assisted: true }
  const bodyweight = { amount: 180, unit: 'lbs' }

  test('the counterweight for 8 hard reps, from bodyweight and the rep max, rounded to more help', () => {
    // 5 reps at 180 is a max of 210; 8 reps need 210 / (1 + 8/30) = 165.8, so 14.2 of help, rounded up to 20
    expect(assistedStart(bodyweight, 5, machine)).toEqual({ reps: 8, weight: { amount: 20, unit: 'lbs' } })
  })

  test('the least help when 8 reps need none, and in the machine\'s unit', () => {
    expect(assistedStart(bodyweight, 12, machine)).toEqual({ reps: 8, weight: { amount: 10, unit: 'lbs' } })
    // 81.6 kg, 2 reps: about 12.9 kg of help, rounded up to 15
    expect(assistedStart(bodyweight, 2, { unit: 'kg', min: 5, step: 5, assisted: true })).toEqual({ reps: 8, weight: { amount: 15, unit: 'kg' } })
  })

  test('null without a bodyweight or a rep max', () => {
    expect(assistedStart(null, 5, machine)).toBeNull()
    expect(assistedStart(bodyweight, undefined, machine)).toBeNull()
  })
})

describe('added weight (a dip belt)', () => {
  const belt = { equipment: 'dip_belt', name: 'dip belt', unit: 'lbs', min: 5, step: 5 }
  const profile = () => ({ ...fixtureProfile(), equipment: { ...fixtureProfile().equipment, dip_bars: {} }, addedWeight: { dips: belt } })
  const rows = (bodyWeights = [{ date: '2026-11-01', weight: '180', unit: 'lbs' }]) => {
    const base = fixtureRows()
    return {
      ...base,
      exercises: [...base.exercises, { _id: 'dips', name: 'Dips' }],
      exerciseEquipment: [...base.exerciseEquipment, { exercise_id: 'dips', equipment_id: equipmentId('dip_bars') }],
      workouts: [...base.workouts,
        { exercise_id: 'dips', date: '2026-11-20', sets: 2, reps: 10, weight: '45', unit: 'lbs' },
        { exercise_id: 'dips', date: '2026-11-23', sets: 1, reps: 15 }],
      bodyWeights
    }
  }
  const dips = context => context.exercises.find(exercise => exercise.id === 'dips')

  test('the exercise stays bodyweight, with the belt as its added load', () => {
    expect(dips(build({ profile: profile(), rows: rows() }))).toMatchObject({
      loadedEquipment: null, load: null, addedEquipment: 'dip_belt', addedLoad: { name: 'dip belt', unit: 'lbs', min: 5, step: 5 }
    })
  })

  test('its estimated max is of bodyweight plus the belt, sets without the belt too', () => {
    // (180 + 45) x (1 + 10/30) = 300 beats 180 x (1 + 15/30) = 270
    expect(dips(build({ profile: profile(), rows: rows() })).estimatedMax).toEqual({ amount: 300, unit: 'lbs' })
    expect(dips(build({ profile: profile(), rows: rows([]) })).estimatedMax).toBeNull()
  })

  test('a bodyweight exercise with a rep max counts bodyweight too; others don\'t', () => {
    const pullup = profile => build({ profile, rows: rows() }).exercises.find(exercise => exercise.id === 'pullup')
    // pull-ups: 3 x 8 at 180 lbs
    expect(pullup({ ...profile(), repMaxes: { pullup: 10 } }).estimatedMax).toEqual({ amount: 228, unit: 'lbs' })
    expect(pullup(profile()).estimatedMax).toBeNull()
  })

  test('a goal on the belt needs bodyweight plus the belt', () => {
    const goal = { exerciseId: 'dips', weight: { amount: 50, unit: 'lbs' }, reps: 10, weeks: 6 }
    // (180 + 50) x (1 + 10/30)
    expect(build({ goal, profile: profile(), rows: rows() }).goal.targetMax).toEqual({ amount: 306.7, unit: 'lbs' })
  })
})

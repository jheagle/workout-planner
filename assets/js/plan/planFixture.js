/**
 * A small gym and history for the plan tests (and later the evals' mocks): rows as the database holds them, a goal,
 * and a plan that passes every check, to break one rule at a time.
 * @module planFixture
 */

/**
 * A fixture muscle's id, from its key: ids are opaque in the database (UUIDs, WP-60), and distinct from the keys
 * here, so a test can tell whether code names a muscle by id or by key.
 * @param {string} key
 * @returns {string}
 */
export const muscleId = key => `muscle-${key}`

/**
 * A fixture equipment row's id, from its key (as muscleId).
 * @param {string} key
 * @returns {string}
 */
export const equipmentId = key => `equipment-${key}`

/** The equipment the fixture's rows and tests name, by key. */
const EQUIPMENT = ['barbell', 'bench', 'pull_up_bar', 'treadmill', 'dip_bars', 'assisted_machine', 'machine', 'dip_belt']

export const fixtureRows = () => ({
  muscles: [
    { _id: muscleId('chest'), key: 'chest', name: 'Pectorals' },
    { _id: muscleId('chest_mid_lower'), key: 'chest_mid_lower', name: 'Mid and lower chest', parent_id: muscleId('chest') },
    { _id: muscleId('quads'), key: 'quads', name: 'Quadriceps' },
    { _id: muscleId('lats'), key: 'lats', name: 'Latissimus Dorsi' },
    { _id: muscleId('triceps'), key: 'triceps', name: 'Triceps' }
  ],
  equipment: EQUIPMENT.map(key => ({ _id: equipmentId(key), key, name: key.replace(/_/g, ' ') })),
  exercises: [
    { _id: 'bench', name: 'Barbell bench press' },
    { _id: 'squat', name: 'Barbell squat' },
    { _id: 'pullup', name: 'Pull-up' },
    { _id: 'treadmill-sprint', name: 'Treadmill sprint' }
  ],
  exerciseMuscle: [
    { exercise_id: 'bench', muscle_id: muscleId('chest_mid_lower'), muscle_rank: 100 },
    { exercise_id: 'bench', muscle_id: muscleId('triceps'), muscle_rank: 50 },
    { exercise_id: 'squat', muscle_id: muscleId('quads'), muscle_rank: 100 },
    { exercise_id: 'pullup', muscle_id: muscleId('lats'), muscle_rank: 100 }
  ],
  exerciseEquipment: [
    { exercise_id: 'bench', equipment_id: equipmentId('barbell') },
    { exercise_id: 'bench', equipment_id: equipmentId('bench') },
    { exercise_id: 'squat', equipment_id: equipmentId('barbell') },
    { exercise_id: 'pullup', equipment_id: equipmentId('pull_up_bar') },
    { exercise_id: 'treadmill-sprint', equipment_id: equipmentId('treadmill') } // not in the gym
  ],
  workouts: [
    { exercise_id: 'bench', date: '2026-11-16', sets: 3, reps: 5, weight: '160', unit: 'lbs' },
    { exercise_id: 'bench', date: '2026-11-23', sets: 3, reps: 5, weight: '165', unit: 'lbs' },
    { exercise_id: 'squat', date: '2026-11-23', sets: 3, reps: 8, weight: '100', unit: 'kg' },
    { exercise_id: 'pullup', date: '2026-11-23', sets: 3, reps: 8 },
    { exercise_id: 'bench', date: '2026-12-30', sets: 3, reps: 5, weight: '300', unit: 'lbs' } // after "today": ignored
  ]
})

export const fixtureProfile = () => ({
  unit: 'lbs',
  daysPerWeek: 3,
  sessionMinutes: 60,
  bodyweight: null,
  equipment: {
    barbell: { unit: 'lbs', min: 45, step: 5 },
    bench: {},
    pull_up_bar: {}
  },
  mustInclude: [],
  avoid: []
})

// 175 x 5 is a max of about 204; the last bench (165 x 5) is about 192.5, and 4 weeks allow about 208
export const fixtureGoal = () => ({ exerciseId: 'bench', weight: { amount: 175, unit: 'lbs' }, reps: 5, weeks: 4 })

export const fixtureToday = () => new Date(2026, 10, 26)

const day = (dayOfWeek, bench, squat, sets, benchReps = 5) => ({
  dayOfWeek,
  exercises: [
    { exerciseId: 'bench', equipmentId: 'barbell', sets, reps: benchReps, weight: { amount: bench, unit: 'lbs' } },
    { exerciseId: 'squat', equipmentId: 'barbell', sets, reps: 8, weight: { amount: squat, unit: 'lbs' } },
    { exerciseId: 'pullup', equipmentId: null, sets, reps: 8, weight: null }
  ]
})

// Mon, Wed, Fri; the bench climbs 165 -> 170 -> 175 -> 175 and the squat from about 220 lbs (100 kg). Week 3 is the
// taper (2 sets instead of 3), week 4 the test. Wednesday's bench is the lighter day: 8 reps instead of 5.
export const validPlan = () => ({
  summary: 'Three full-body days a week, adding 5 lbs to the bench each week, a lighter week 3, then the goal.',
  weeks: [[165, 225, 3], [170, 230, 3], [175, 235, 2], [175, 240, 3]].map(([bench, squat, sets], index) => ({
    week: index + 1,
    days: [day(1, bench, squat, sets), day(3, bench, squat, sets, 8), day(5, bench, squat, sets)]
  }))
})

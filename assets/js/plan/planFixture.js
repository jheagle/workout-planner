/**
 * A plan that passes every check on core's fixture (a small gym and history), to break one rule at a time.
 * @module planFixture
 */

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

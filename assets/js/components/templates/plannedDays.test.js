// Pure helpers; the module destructures the treeloomComponents global at load, so a stub goes in first (require, not
// import, so it runs after the assignment; see lastSessionDisplay.test.js)
global.treeloomComponents = { element: () => {}, heading: () => {}, listItem: () => {}, paragraph: () => {}, text: () => {}, unorderedList: () => {} }
const { formatPlannedDay, formatPlannedExercise } = require('./plannedDays.js')

describe('formatPlannedDay', () => {
  test('names the weekday, the week and its kind', () => {
    expect(formatPlannedDay({ date: '2026-12-14', week: 2, kind: 'build' })).toBe('Monday 2026-12-14, week 2 (build)')
    expect(formatPlannedDay({ date: '2026-12-17', week: 2, kind: 'lighter' })).toBe('Thursday 2026-12-17, week 2 (lighter)')
  })
})

describe('formatPlannedExercise', () => {
  const planned = { name: 'Bench Press', sets: 3, reps: 5, weight: '145', unit: 'lbs' }

  test('shows the weight in the preferred unit, with the planned weight in brackets', () => {
    expect(formatPlannedExercise(planned, 'kg')).toBe('Bench Press: 3x5 at 65.8 kg (145 lbs)')
    expect(formatPlannedExercise(planned, 'lbs')).toBe('Bench Press: 3x5 at 145 lbs')
  })

  test('leaves the weight out for bodyweight work', () => {
    expect(formatPlannedExercise({ name: 'Pull-ups', sets: 2, reps: 8 }, 'kg')).toBe('Pull-ups: 2x8')
  })
})

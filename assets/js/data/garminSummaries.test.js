import { garminGroups, garminName, garminSessions, splitReps } from './garminSummaries.js'

describe('splitReps', () => {
  test('even numbers, larger sets first', () => {
    expect(splitReps(32, 3)).toEqual([12, 10, 10])
    expect(splitReps(30, 3)).toEqual([10, 10, 10])
    expect(splitReps(47, 4)).toEqual([12, 12, 12, 11])
    expect(splitReps(10, 1)).toEqual([10])
  })
})

describe('garminGroups', () => {
  test('average weight in lbs, corrected when lbs were typed as kg', () => {
    const exercise = { category: 'PULL_UP', subCategory: 'LAT_PULLDOWN', sets: 1, reps: 8, volume: 8 * 170 * 453.59237 * 2.2046 }
    expect(garminName(exercise)).toBe('lat_pulldown')
    expect(garminGroups(exercise)[0].weight).toBe(375)
    expect(garminGroups(exercise, 1 / 2.2046)[0]).toMatchObject({ sets: 1, reps: 8, weight: 170, unit: 'lbs' })
    expect(garminGroups({ sets: 2, reps: 20, volume: 0 })).toEqual([
      { sets: 1, reps: 10, seconds: null, weight: null, unit: null, note: 'from Garmin totals: reps split estimated' },
      { sets: 1, reps: 10, seconds: null, weight: null, unit: null, note: 'from Garmin totals: reps split estimated' }
    ])
  })
})

describe('garminSessions', () => {
  test('maps names, skips known days and unknown exercises, lists unmapped names', () => {
    const activities = [
      { activityId: 1, activityType: 'strength_training', name: 'Strength', startTimeGmt: 1, summarizedExerciseSets: [{ category: 'PULL_UP', sets: 3, reps: 30, volume: 0 }, { category: 'UNKNOWN', sets: 1, reps: 12, volume: 0 }, { category: 'CURL', sets: 3, reps: 24, volume: 0 }] },
      { activityId: 2, activityType: 'strength_training', name: 'Strength', startTimeGmt: 2, summarizedExerciseSets: [{ category: 'PULL_UP', sets: 1, reps: 5, volume: 0 }] },
      { activityId: 3, activityType: 'running', startTimeGmt: 3, summarizedExerciseSets: [] }
    ]
    const days = { 1: '2024-09-19', 2: '2024-09-20' }
    const { sessions, unmapped } = garminSessions(activities, {
      day: time => days[time],
      before: '2025-07-07',
      skipDates: new Set(['2024-09-20']),
      names: { pull_up: 'Pull-ups', unknown: 'skip' },
      match: name => ({ exerciseId: 'p', exercise: name })
    })
    expect(sessions.map(session => [session.date, session.activityId, session.lines.map(line => [line.name, line.exercise, line.groups.length])]))
      .toEqual([['2024-09-19', 'garmin-1', [['pull_up', 'Pull-ups', 3]]]])
    expect(unmapped).toEqual(['curl'])
  })

  test('a day\'s fix can name another exercise and add a note', () => {
    const activities = [{ activityId: 1, activityType: 'strength_training', name: 'Strength', startTimeGmt: 1, summarizedExerciseSets: [{ category: 'SQUAT', sets: 1, reps: 12, volume: 12 * 60 * 453.59237 * 2.2046 }] }]
    const { sessions } = garminSessions(activities, {
      day: () => '2024-09-09',
      before: '2025-07-07',
      skipDates: new Set(),
      names: { squat: 'Barbell Squat' },
      fixes: { '2024-09-09': { squat: { factor: 0.4536, exercise: 'Dumbbell Squat', note: '60 lb dumbbell in each hand' } } },
      match: name => ({ exercise: name })
    })
    expect(sessions[0].lines[0].exercise).toBe('Dumbbell Squat')
    expect(sessions[0].lines[0].groups[0]).toMatchObject({ reps: 12, weight: 60, unit: 'lbs' })
    expect(sessions[0].lines[0].groups[0].note).toMatch(/^60 lb dumbbell in each hand; from Garmin totals/)
  })
})

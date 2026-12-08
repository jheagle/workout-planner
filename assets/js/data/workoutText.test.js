import { contextLines, nameKey, parseWorkoutLine, parseWorkoutText } from './workoutText.js'

describe('parseWorkoutLine', () => {
  test('weight, sets and reps', () => {
    expect(parseWorkoutLine('MTS Row: 95lbs, 3x8')).toEqual({ name: 'MTS Row', groups: [{ sets: 3, reps: 8, seconds: null, weight: 95, unit: 'lbs' }] })
    expect(parseWorkoutLine('Leg Press: 90kg, 3x12').groups[0]).toEqual({ sets: 3, reps: 12, seconds: null, weight: 90, unit: 'kg' })
  })

  test('several groups, the weight carrying over until a new one', () => {
    expect(parseWorkoutLine('Cable Overhead Extension: 50lbs, 10; 65lbs, 2x10').groups).toEqual([
      { sets: 1, reps: 10, seconds: null, weight: 50, unit: 'lbs' },
      { sets: 2, reps: 10, seconds: null, weight: 65, unit: 'lbs' }
    ])
    expect(parseWorkoutLine('Shoulder Press: 130lbs, 2x8; 6').groups.map(group => [group.sets, group.reps, group.weight]))
      .toEqual([[2, 8, 130], [1, 6, 130]])
  })

  test('bodyweight work, (PR) marks, "reps", and holds', () => {
    expect(parseWorkoutLine('Pull-ups: 3x12').groups).toEqual([{ sets: 3, reps: 12, seconds: null, weight: null, unit: null }])
    expect(parseWorkoutLine('Seated leg curls: (PR) 190lbs, 3x10').groups[0].weight).toBe(190)
    expect(parseWorkoutLine('Hanging Leg Raise: 8').groups[0]).toEqual({ sets: 1, reps: 8, seconds: null, weight: null, unit: null })
    expect(parseWorkoutLine('Hanging L-sit: 2x 30 seconds').groups[0]).toEqual({ sets: 2, reps: null, seconds: 30, weight: null, unit: null })
  })

  test('comma lists of work, and m:ss holds', () => {
    expect(parseWorkoutLine('Pull-ups: 2x10, 6, 4').groups.map(group => [group.sets, group.reps])).toEqual([[2, 10], [1, 6], [1, 4]])
    expect(parseWorkoutLine('MTS Decline Press: 70lbs, 8, 6').groups.map(group => [group.reps, group.weight])).toEqual([[8, 70], [6, 70]])
    expect(parseWorkoutLine('Hanging L Sit: 5x0:30').groups[0]).toEqual({ sets: 5, reps: null, seconds: 30, weight: null, unit: null })
    expect(parseWorkoutLine('Plank: 2:00').groups[0].seconds).toBe(120)
  })

  test('leaves anything else for the model, and skips prose', () => {
    expect(parseWorkoutLine('Barbell squats: (PR) 165lbs, 3x10 reps; reducing weight 3x reps till failure.')).toEqual({ unread: true, name: 'Barbell squats' })
    expect(parseWorkoutLine('Pistol Squat: 10 alternating, focus on depth').unread).toBe(true)
    expect(parseWorkoutLine('Box jumps: 24", 3x10.').unread).toBe(true)
    expect(parseWorkoutLine('Dumbbell Deadlift: 2x100lbs, 3x8').unread).toBe(true)
    expect(parseWorkoutLine('Overhead Cable Extensions: 67.5lbs, 10; 70.5, 8').unread).toBe(true)
    expect(parseWorkoutLine('Arms and shoulders:')).toEqual({ skip: true })
    expect(parseWorkoutLine('I was not able to get to the gym so I did some workouts at home today: 2 of them')).toEqual({ skip: true })
    expect(parseWorkoutLine('')).toEqual({ skip: true })
  })
})

describe('parseWorkoutText', () => {
  test('keeps line numbers for both lists', () => {
    const text = 'Lower body workout\n\nRomanian Deadlift: 225lbs, 3x10 \nPistol Squat: 10 alternating\n'
    expect(parseWorkoutText(text)).toEqual({
      exercises: [{ line: 2, name: 'Romanian Deadlift', groups: [{ sets: 3, reps: 10, seconds: null, weight: 225, unit: 'lbs' }] }],
      unread: [{ line: 3, text: 'Pistol Squat: 10 alternating' }]
    })
  })
})

describe('nameKey', () => {
  test('ignores case, punctuation and plurals', () => {
    expect(nameKey('Pull-ups')).toBe('pull up')
    expect(nameKey('pull up')).toBe('pull up')
    expect(nameKey('Hanging Legs Raises')).toBe('hanging leg raise')
    expect(nameKey('Hip Adduction')).toBe('hip adduction')
    expect(nameKey('Press')).toBe('press')
  })
})

describe('contextLines', () => {
  test('finds weights and vests outside exercise lines', () => {
    const text = 'Continue at home\nWith 20lbs(9kg) weighted vest\nNeutral grip pull-ups: 5x6\n120lbs 3x10\nFelt good today'
    expect(contextLines(text)).toEqual([{ line: 1, text: 'With 20lbs(9kg) weighted vest' }, { line: 3, text: '120lbs 3x10' }])
    expect(contextLines('Pull-ups: 3x12')).toEqual([])
  })
})

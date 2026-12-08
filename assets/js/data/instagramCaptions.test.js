import { captionDay, captionRows } from './instagramCaptions.js'

describe('captionDay', () => {
  test('the posted day, or the day a first line names', () => {
    expect(captionDay({ date: '2025-03-30', text: 'Back at the gym\nMTS Chest Press: 70lbs, 3x8' })).toBe('2025-03-30')
    expect(captionDay({ date: '2025-04-02', text: 'March 12\nThe morning run didn\'t go well' })).toBe('2025-03-12')
    expect(captionDay({ date: '2025-01-05', text: 'December 30\nGym' })).toBe('2024-12-30')
    expect(captionDay({ date: '2024-12-28', text: 'Yesterday general workout\n' })).toBe('2024-12-27')
    expect(captionDay({ date: '2025-01-01', text: 'Last night: home push workout' })).toBe('2024-12-31')
    expect(captionDay({ date: '2025-02-01', text: 'Yesterday did some at home workout. Today I went to the gym' })).toBe('2025-02-01')
  })
})

describe('captionRows', () => {
  test('keeps typed strength workouts, leaves out runs and chat', () => {
    const rows = captionRows([
      { date: '2024-12-04', timestamp: 1, text: 'Smith Squats: 205lbs, 5x8\nPec flys: 160lbs, 4x8' },
      { date: '2025-02-11', timestamp: 2, text: '9x0:10@3:00/km\nWarm-up 15 minutes at 5:45/km' },
      { date: '2025-02-12', timestamp: 3, text: 'Daily check in, feeling good' },
      { date: '2024-09-14', timestamp: 4, text: 'Daily check in at 68.4kg (151lbs)' },
      { date: '2024-10-20', timestamp: 5, text: 'Today\'s weigh in at 70.4kg (155lbs)\nCalories: 787' }
    ])
    expect(rows.map(row => [row['Activity ID'], row.date, row['Activity Name']])).toEqual([['instagram-1', '2024-12-04', 'Smith Squats: 205lbs, 5x8']])
  })
})

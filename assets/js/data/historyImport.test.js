/**
 * @jest-environment node
 */
import { setUp } from 'test-filesystem'
import { configure, query, quote } from './index.js'
import { createTestDatabase } from './testDatabase.js'
import { historyRows, importHistory } from './historyImport.js'

const databasePath = 'history-import-test-database/'
setUp.setDefaults(databasePath)

const group = (sets, reps, weight = null, unit = null, extra = {}) => ({ sets, reps, seconds: null, weight, unit, note: null, ...extra })
const review = {
  sessions: [
    {
      date: '2024-05-13',
      lines: [
        { name: 'Barbell squats', exercise: 'Barbell Squat', exerciseId: null, groups: [group(3, 10, 165, 'lbs')] },
        { name: 'Box jumps', exercise: 'Box Jumps', isNew: true, exerciseId: null, groups: [group(3, 10, null, null, { note: 'box height 24 inches' })] },
        { name: 'Pistol', exercise: null, exerciseId: null, groups: [group(3, 5)] }
      ]
    },
    { date: '2024-06-02', lines: [{ name: 'Bench', exercise: 'Bench Press', exerciseId: null, groups: [group(3, 10, 115, 'lbs')] }] },
    {
      date: '2024-06-09',
      lines: [
        { name: 'Bench', exercise: 'Bench Press', exerciseId: null, groups: [group(2, 8, 60, 'lbs'), group(1, 6, 65, 'lbs')] },
        { name: 'Plank', exercise: 'Plank', exerciseId: null, groups: [{ sets: 1, reps: null, seconds: 120, weight: null, unit: null, note: null }] },
        { name: 'Odd', exercise: 'Bench Press', exerciseId: null, groups: [{ sets: 5, reps: null, seconds: null, weight: 30, unit: 'lbs', note: null }] }
      ]
    }
  ]
}

describe('historyRows', () => {
  test('a row per set group, in order per date; skips known dates, unmapped names and groups with no reps or time', () => {
    const ids = new Map([['Barbell Squat', 'sq'], ['Box Jumps', 'box'], ['Bench Press', 'bp'], ['Plank', 'pl']])
    const { rows, skippedDates, unmapped } = historyRows(review, ids, { existingDates: new Set(['2024-06-02']) })
    expect(rows.map(row => [row.date, row.order, row.exercise_id, row.sets, row.reps, row.seconds, row.weight, row.unit, row.note, row.source])).toEqual([
      ['2024-05-13', 0, 'sq', 3, 10, undefined, '165', 'lbs', '', 'strava'],
      ['2024-05-13', 1, 'box', 3, 10, undefined, undefined, undefined, 'box height 24 inches', 'strava'],
      ['2024-06-09', 0, 'bp', 2, 8, undefined, '60', 'lbs', '', 'strava'],
      ['2024-06-09', 1, 'bp', 1, 6, undefined, '65', 'lbs', '', 'strava'],
      ['2024-06-09', 2, 'pl', 1, undefined, 120, undefined, undefined, '', 'strava']
    ])
    expect(skippedDates).toEqual(['2024-06-02'])
    expect(unmapped).toEqual([{ date: '2024-05-13', name: 'Pistol' }])
  })
})

describe('importHistory', () => {
  beforeEach(() => setUp.beforeEach().then(() => createTestDatabase(databasePath)).then(() => configure({ databasePath })))
  afterEach(setUp.afterEach)

  test('creates the new exercises it uses, inserts the rows with their source, and adds nothing the second time', async () => {
    const small = { sessions: [review.sessions[0], { date: '2024-06-05', lines: review.sessions[1].lines }] }
    const newExercises = [{ name: 'Box Jumps', description: 'Jumps onto a box.' }, { name: 'Unused', description: '' }]
    const [[before]] = await Promise.all([query('read workouts')])

    const first = await importHistory(query, quote, small, newExercises)
    expect(first.created).toEqual(['Box Jumps'])
    expect(first.inserted).toBe(1)
    // Barbell Squat isn't in the test database, so that line is unmapped; 2024-06-05 already has workouts
    expect(first.skippedDates).toEqual(['2024-06-05'])
    expect(first.unmapped.map(each => each.name)).toEqual(['Barbell squats', 'Pistol'])

    const [rows] = await query("read workouts where source = 'strava'")
    expect(rows.map(row => [row.date, row.sets, row.reps, row.note])).toEqual([['2024-05-13', 3, 10, 'box height 24 inches']])
    const [[box]] = await query("read exercises where name = 'Box Jumps'")
    expect(box.description).toBe('Jumps onto a box.')

    const second = await importHistory(query, quote, small, newExercises)
    expect(second).toMatchObject({ created: [], inserted: 0 })
    const [after] = await query('read workouts')
    expect(after).toHaveLength(before.length + 1)
  })
})

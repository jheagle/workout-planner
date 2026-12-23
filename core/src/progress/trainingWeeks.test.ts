import { expect, test } from 'vitest'
import type { ActiveDays } from './types.ts'
import { trainingWeeks } from './trainingWeeks.ts'

const days: ActiveDays = {
  // Monday, and Sunday of the same week; then the Monday after
  lifting: ['2026-01-05', '2026-01-11', '2026-01-12'],
  // The 5th has lifting too
  other: ['2026-01-05', '2026-01-06']
}

test('counts the days of each week from Monday, with the empty weeks, up to this one', () => {
  expect(trainingWeeks(days, '2026-01-25', 4)).toEqual([
    { week: '2025-12-29', lifting: 0, otherOnly: 0 },
    { week: '2026-01-05', lifting: 2, otherOnly: 1 },
    { week: '2026-01-12', lifting: 1, otherOnly: 0 },
    { week: '2026-01-19', lifting: 0, otherOnly: 0 }
  ])
})

test('starts a new week on Monday, over a clock change', () => {
  expect(trainingWeeks({ lifting: ['2026-03-08', '2026-03-09'], other: [] }, '2026-03-09', 2)).toEqual([
    { week: '2026-03-02', lifting: 1, otherOnly: 0 },
    { week: '2026-03-09', lifting: 1, otherOnly: 0 }
  ])
})

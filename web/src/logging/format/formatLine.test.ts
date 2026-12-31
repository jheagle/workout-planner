import { expect, test } from 'vitest'
import { formatLine } from './formatLine'

test("shows the weight in the viewer's unit, with the one lifted in brackets", () => {
  const line = { sets: 3, reps: 10, weight: { amount: 150, unit: 'lbs' } } as const
  expect(formatLine(line, 'kg')).toBe('3 x 10 at 68 kg (150 lbs)')
  expect(formatLine(line, 'lbs')).toBe('3 x 10 at 150 lbs')
})

test('leaves the weight out for bodyweight work, and names seconds', () => {
  expect(formatLine({ sets: 2, reps: 8, weight: null }, 'kg')).toBe('2 x 8')
  expect(formatLine({ seconds: 45, weight: null }, 'kg')).toBe('1 x 45 seconds')
})

test('says how many reps were left, when that is known', () => {
  const line = { sets: 2, reps: 8, weight: { amount: 50, unit: 'kg' } } as const
  expect(formatLine({ ...line, rir: 0 }, 'kg')).toBe('2 x 8 at 50 kg · 0 reps in reserve')
  expect(formatLine({ ...line, rir: 4 }, 'kg')).toBe('2 x 8 at 50 kg · 4+ reps in reserve')
})

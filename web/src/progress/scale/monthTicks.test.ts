import { expect, test } from 'vitest'
import { monthTicks } from './monthTicks'

test('marks every month when there is room', () => {
  expect(monthTicks('2025-11-15', '2026-02-03', 6)).toEqual(['2025-12-01', '2026-01-01', '2026-02-01'])
  expect(monthTicks('2026-01-01', '2026-01-20', 6)).toEqual(['2026-01-01'])
})

test('skips months when there is less, on the same ones each year', () => {
  expect(monthTicks('2024-08-29', '2026-11-23', 5)).toEqual(['2025-01-01', '2025-07-01', '2026-01-01', '2026-07-01'])
  expect(monthTicks('2024-08-29', '2026-11-23', 3)).toEqual(['2025-01-01', '2026-01-01'])
})

test('gives none when no month starts in between', () => {
  expect(monthTicks('2026-01-05', '2026-01-20', 6)).toEqual([])
})

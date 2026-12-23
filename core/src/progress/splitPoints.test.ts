import { expect, test } from 'vitest'
import { splitPoints } from './splitPoints.ts'
import type { ProgressPoint } from './types.ts'

const [first, second, third]: [ProgressPoint, ProgressPoint, ProgressPoint] =
  [{ date: '2026-01-05', amount: 100 }, { date: '2026-01-12', amount: 110 }, { date: '2026-01-19', amount: 50 }]
const points = [first, second, third]

test('starts a new piece on each day given, whatever their order', () => {
  expect(splitPoints(points, ['2026-01-19'])).toEqual([[first, second], [third]])
  expect(splitPoints(points, ['2026-01-19', '2026-01-10'])).toEqual([[first], [second], [third]])
})

test('keeps one piece when there is nothing to split', () => {
  expect(splitPoints(points, [])).toEqual([points])
  expect(splitPoints(points, ['2025-12-01', '2026-02-01'])).toEqual([points])
  expect(splitPoints([], ['2026-01-10'])).toEqual([])
})

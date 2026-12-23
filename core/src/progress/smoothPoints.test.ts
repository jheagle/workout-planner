import { describe, expect, test } from 'vitest'
import { daysBetween } from './daysBetween.ts'
import { smoothPoints } from './smoothPoints.ts'
import type { ProgressPoint } from './types.ts'

describe('smoothPoints', () => {
  test('averages the points up to that many days before and after', () => {
    const points: ProgressPoint[] = [
      { date: '2026-01-01', amount: 10 },
      { date: '2026-01-03', amount: 20 },
      { date: '2026-01-05', amount: 60 },
      { date: '2026-02-01', amount: 7 }
    ]
    expect(smoothPoints(points, 2)).toEqual([
      { date: '2026-01-01', amount: 15 },
      { date: '2026-01-03', amount: 30 },
      { date: '2026-01-05', amount: 40 },
      { date: '2026-02-01', amount: 7 }
    ])
    expect(smoothPoints([], 7)).toEqual([])
  })

  test('matches averaging every window on its own, with gaps and two points on one day', () => {
    const points = Array.from({ length: 90 }, (_, index) => ({
      date: new Date(Date.UTC(2026, 0, 1 + Math.floor(index * 1.7) + (index > 40 ? 30 : 0))).toISOString().slice(0, 10) as ProgressPoint['date'],
      amount: 70 + (index * 37 % 11)
    }))
    const repeated = [...points, ...points.slice(10, 15)].toSorted((a, b) => a.date.localeCompare(b.date))
    const smoothed = smoothPoints(repeated, 7)
    repeated.forEach(({ date }, index) => {
      const near = repeated.filter(point => Math.abs(daysBetween(date, point.date)) <= 7)
      expect(smoothed[index]?.date).toBe(date)
      expect(smoothed[index]?.amount).toBeCloseTo(near.reduce((sum, point) => sum + point.amount, 0) / near.length, 9)
    })
  })
})

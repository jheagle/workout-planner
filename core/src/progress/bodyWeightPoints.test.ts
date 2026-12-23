import { expect, test } from 'vitest'
import type { BodyWeight } from '../records/types.ts'
import { bodyWeightPoints } from './bodyWeightPoints.ts'

const weighIn = (row: Omit<BodyWeight, '_id'>): BodyWeight => ({ _id: '00000000-0000-4000-8000-000000000001', ...row })

test('gives the weigh-ins in date order and one unit, without the ones that are no weight', () => {
  const rows = [
    weighIn({ date: '2026-02-01', weight: '100', unit: 'lbs' }),
    weighIn({ date: '2026-01-01', weight: '74.3', unit: 'kg' }),
    weighIn({ date: '2026-01-02', weight: 0, unit: 'kg' }),
    weighIn({ date: '2026-01-03', weight: 'heavy' as `${number}`, unit: 'kg' })
  ]
  const points = bodyWeightPoints(rows, 'kg')
  expect(points.map(({ date }) => date)).toEqual(['2026-01-01', '2026-02-01'])
  expect(points[0]?.amount).toBe(74.3)
  expect(points[1]?.amount).toBeCloseTo(45.359237, 6)
})

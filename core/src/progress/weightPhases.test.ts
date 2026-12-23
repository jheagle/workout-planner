import { describe, expect, test } from 'vitest'
import type { ProgressPoint } from './types.ts'
import { weightPhases } from './weightPhases.ts'

/** One weight a month, from January 2026. */
const monthly = (...amounts: number[]): ProgressPoint[] =>
  amounts.map((amount, index) => ({ date: `2026-${String(index + 1).padStart(2, '0')}-01` as ProgressPoint['date'], amount }))

describe('weightPhases', () => {
  test('splits at the turning points', () => {
    expect(weightPhases(monthly(70, 72, 75, 73, 70, 71, 73), 0.02)).toEqual([
      { kind: 'bulk', from: '2026-01-01', to: '2026-03-01' },
      { kind: 'cut', from: '2026-03-01', to: '2026-05-01' },
      { kind: 'bulk', from: '2026-05-01', to: '2026-07-01' }
    ])
  })

  test('keeps a small move back in the phase it is in', () => {
    expect(weightPhases(monthly(75, 73, 73.5, 71, 71.5, 70), 0.02)).toEqual([{ kind: 'cut', from: '2026-01-01', to: '2026-06-01' }])
  })

  test('starts at the lowest or highest point, not at the first one', () => {
    expect(weightPhases(monthly(70.5, 70, 72, 73), 0.02)).toEqual([{ kind: 'bulk', from: '2026-02-01', to: '2026-04-01' }])
  })

  test('gives none when the weight never moved that far, or was never logged', () => {
    expect(weightPhases(monthly(70, 70.5, 69.8, 70.2), 0.02)).toEqual([])
    expect(weightPhases([], 0.02)).toEqual([])
  })
})

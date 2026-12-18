import { describe, expect, test } from 'vitest'
import { formatPlannedDay } from './formatPlannedDay'

describe('formatPlannedDay', () => {
  test('names the weekday, the week and its kind', () => {
    expect(formatPlannedDay({ date: '2026-12-14', week: 2, kind: 'build' })).toBe('Monday 2026-12-14, week 2 (build)')
    expect(formatPlannedDay({ date: '2026-12-17', week: 2, kind: 'lighter' })).toBe('Thursday 2026-12-17, week 2 (lighter)')
  })
})

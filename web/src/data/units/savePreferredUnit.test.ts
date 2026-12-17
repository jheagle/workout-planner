import { describe, expect, test } from 'vitest'
import { savePreferredUnit, UNIT_KEY } from './savePreferredUnit'

describe('savePreferredUnit', () => {
  test('saves the preferred unit to localStorage', () => {
    const unit = 'kg'
    const result = savePreferredUnit(unit)
    expect(result).toBe(unit)
    expect(window.localStorage.getItem(UNIT_KEY)).toBe(unit)
  })
})

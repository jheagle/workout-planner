import { describe, expect, test } from 'vitest'
import { defaultUnit } from './defaultUnit.ts'

describe('defaultUnit', () => {
  test('defaults to lbs only where it is the everyday unit', () => {
    expect(defaultUnit('en-US')).toBe('lbs')
    expect(defaultUnit('en-CA')).toBe('kg')
    expect(defaultUnit('fr-FR')).toBe('kg')
    expect(defaultUnit()).toBe('kg')
  })
})

import { describe, expect, test } from 'vitest'
import { convertWeight } from './convertWeight.ts'

describe('convertWeight', () => {
    test('converts between lbs and kg exactly, and back', () => {
        expect(convertWeight(100, 'lbs', 'kg')).toBeCloseTo(45.359237, 6)
        expect(convertWeight(convertWeight(225, 'lbs', 'kg'), 'kg', 'lbs')).toBeCloseTo(225, 9)
        expect(convertWeight(60, 'kg', 'kg')).toBe(60)
    })
})

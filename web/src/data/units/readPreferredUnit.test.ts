import { describe, expect, test } from 'vitest'
import { readPreferredUnit } from './readPreferredUnit'
import { UNIT_KEY } from "./savePreferredUnit"

describe('readPreferredUnit', () => {
    test('returns the preferred unit from localStorage if it is valid', () => {
        window.localStorage.setItem(UNIT_KEY, 'kg')
        expect(readPreferredUnit()).toBe('kg')

        window.localStorage.setItem(UNIT_KEY, 'lbs')
        expect(readPreferredUnit()).toBe('lbs')
    })
})

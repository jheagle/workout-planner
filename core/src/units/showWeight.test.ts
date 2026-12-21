import { describe, expect, test } from 'vitest'
<<<<<<< HEAD
import { showWeight } from './showWeight'
=======
import { showWeight } from './showWeight.ts'
>>>>>>> main

describe('showWeight', () => {
  test('shows a weight in the preferred unit, with the entered one alongside when they differ', () => {
    expect(showWeight({ amount: 180, unit: 'lbs' }, 'kg')).toEqual({ text: '81.6 kg', entered: '180 lbs' })
    expect(showWeight({ amount: 20, unit: 'kg' }, 'kg')).toEqual({ text: '20 kg', entered: null })
    expect(showWeight({ amount: 20, unit: 'kg' }, 'lbs')).toEqual({ text: '44.1 lbs', entered: '20 kg' })
    expect(showWeight(null, 'kg')).toBeNull()
  })
})

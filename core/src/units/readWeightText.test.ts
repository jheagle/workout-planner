import { describe, expect, test } from 'vitest'
<<<<<<< HEAD
import { readWeightText } from './readWeightText'
=======
import { readWeightText } from './readWeightText.ts'
>>>>>>> main

describe('readWeightText', () => {
  test.each([
    ['180lbs', { amount: 180, unit: 'lbs' }, null],
    ['67.5lbs', { amount: 67.5, unit: 'lbs' }, null],
    ['2x40lbs', { amount: 80, unit: 'lbs' }, null],
    ['20kg', { amount: 20, unit: 'kg' }, null],
    ['0:30', null, 30],
    ['2:00', null, 120],
    ['30 seconds', null, 30],
    ['', null, null],
    ['heavy', null, null]
  ])('readWeightText(%p)', (text, weight, seconds) => {
    expect(readWeightText(text)).toEqual({ weight, seconds })
  })
})

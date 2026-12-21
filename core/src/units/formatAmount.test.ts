import { describe, expect, test } from 'vitest'
import { formatAmount } from './formatAmount.ts'

describe('formatAmount', () => {
  test.each([[67.5, '67.5'], [81.64663, '81.6'], [225, '225'], [99.96, '100']])('formatAmount(%p) is %p', (amount, expected) => {
    expect(formatAmount(amount)).toBe(expected)
  })
})

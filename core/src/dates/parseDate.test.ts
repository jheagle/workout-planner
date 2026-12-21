import { describe, expect, test } from 'vitest'
<<<<<<< HEAD
import { localDate } from './localDate'
import { parseDate } from './parseDate'
=======
import { localDate } from './localDate.ts'
import { parseDate } from './parseDate.ts'
>>>>>>> main

describe('parseDate', () => {
  test('reads real YYYY-MM-DD dates only', () => {
    expect(localDate(parseDate('2027-02-28'))).toBe('2027-02-28')
    expect(parseDate('2027-02-30')).toBeNull()
    // @ts-expect-error intentionally passing bad parameter for runtime check
    expect(parseDate('Feb 3')).toBeNull()
  })
})

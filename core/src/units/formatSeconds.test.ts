import { describe, expect, test } from 'vitest'
<<<<<<< HEAD
import { formatSeconds } from './formatSeconds'
=======
import { formatSeconds } from './formatSeconds.ts'
>>>>>>> main

describe('formatSeconds', () => {
  test.each([[30, '0:30'], [125, '2:05'], [60, '1:00']])('formatSeconds(%p) is %p', (seconds, expected) => {
    expect(formatSeconds(seconds)).toBe(expected)
  })
})

import { expect, test } from 'vitest'
import { addDays } from '../../../core/src/dates/addDays'
import { tipFor } from './tipFor'
import { TIPS } from './tips'

test('each day has the next tip, and all of them come by', () => {
  const days = TIPS.map((_, index) => tipFor(addDays('2026-12-26', index)))
  expect(new Set(days).size).toBe(TIPS.length)
  expect(tipFor(addDays('2026-12-26', TIPS.length))).toBe(days[0])
})

test('two days in a row are about different things', () => {
  TIPS.forEach(({ kind }, index) => { expect(TIPS[(index + 1) % TIPS.length]?.kind).not.toBe(kind) })
})

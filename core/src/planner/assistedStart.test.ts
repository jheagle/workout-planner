import { expect, test } from 'vitest'
import type { LoadSteps, SetWeight } from '../gym/types.ts'
import { assistedStart } from './assistedStart.ts'

const machine: LoadSteps = { unit: 'lbs', min: 10, step: 10, max: 180, assisted: true }
const bodyweight: SetWeight = { amount: 180, unit: 'lbs' }

test('the counterweight for 8 hard reps, from bodyweight and the rep max, rounded to more help', () => {
  // 5 reps at 180 is a max of 210; 8 reps need 210 / (1 + 8/30) = 165.8, so 14.2 of help, rounded up to 20
  expect(assistedStart(bodyweight, 5, machine)).toEqual({ reps: 8, weight: { amount: 20, unit: 'lbs' } })
})

test("the least help when 8 reps need none, and in the machine's unit", () => {
  expect(assistedStart(bodyweight, 12, machine)).toEqual({ reps: 8, weight: { amount: 10, unit: 'lbs' } })
  // 81.6 kg, 2 reps: about 12.9 kg of help, rounded up to 15
  expect(assistedStart(bodyweight, 2, { unit: 'kg', min: 5, step: 5, assisted: true })).toEqual({ reps: 8, weight: { amount: 15, unit: 'kg' } })
})

test('null without a bodyweight or a rep max', () => {
  expect(assistedStart(null, 5, machine)).toBeNull()
  expect(assistedStart(bodyweight, undefined, machine)).toBeNull()
})

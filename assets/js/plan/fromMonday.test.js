import { expect, test } from '@jest/globals'
import { fromMonday } from './fromMonday.js'

const today = new Date(2026, 10, 26) // a Thursday
const startOf = (startDate, from = today) => fromMonday({ weeks: 4, startDate }, from).startDate

test('without a start date, the next Monday; on a Monday, the one a week later', () => {
  expect(fromMonday({ weeks: 4 }, today)).toEqual({ weeks: 4, startDate: '2026-11-30' })
  expect(startOf(undefined, new Date(2026, 10, 29))).toBe('2026-11-30') // a Sunday
  expect(startOf(undefined, new Date(2026, 10, 30, 21, 30))).toBe('2026-12-07')
})

test('a chosen Monday stays, any other day gives the Monday after it', () => {
  expect(startOf('2026-12-07')).toBe('2026-12-07')
  expect(startOf('2026-12-05')).toBe('2026-12-07')
})

test("a day in the past, or one that isn't a date, stays for checkGoal to report", () => {
  expect(startOf('2026-11-25')).toBe('2026-11-25')
  expect(startOf('2026-02-30')).toBe('2026-02-30')
})

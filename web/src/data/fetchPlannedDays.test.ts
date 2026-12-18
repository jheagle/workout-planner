import { describe, expect, test, vi } from 'vitest'
import type { PlannedDay } from '../../../core/src/records/types'
import { fetchPlannedDays, isPlannedDay } from './fetchPlannedDays'

const day: PlannedDay = {
  date: '2026-12-21',
  week: 1,
  kind: 'build',
  exercises: [{ name: 'Barbell bench press', sets: 3, reps: 5, weight: '185', unit: 'lbs' }]
}

/**
 * A fetch that answers with this body and status.
 * @param body - What the API answers, as JSON.
 * @param status - The HTTP status.
 */
const answering = (body: unknown, status = 200) => vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status })))

describe('fetchPlannedDays', () => {
  test('asks the API for the days from a date on, two by default', async () => {
    const fetchFn = answering([day])
    expect(await fetchPlannedDays('2026-12-21', undefined, fetchFn)).toEqual([day])
    expect(fetchFn).toHaveBeenCalledWith('/api/planned-days?from=2026-12-21&days=2')
  })

  test('asks for as many days as given', async () => {
    const fetchFn = answering([])
    expect(await fetchPlannedDays('2026-12-21', 7, fetchFn)).toEqual([])
    expect(fetchFn).toHaveBeenCalledWith('/api/planned-days?from=2026-12-21&days=7')
  })

  test("throws the API's error message", async () => {
    await expect(fetchPlannedDays('2026-12-21', 99, answering({ error: 'days must be a whole number from 1 to 28' }, 400)))
      .rejects.toThrow("Couldn't read the planned days: days must be a whole number from 1 to 28")
  })

  test("throws on an error that isn't the API's JSON (the API isn't running)", async () => {
    const fetchFn = vi.fn(() => Promise.resolve(new Response('Bad gateway', { status: 502, statusText: 'Bad Gateway' })))
    await expect(fetchPlannedDays('2026-12-21', 2, fetchFn)).rejects.toThrow("Couldn't read the planned days: Bad Gateway")
  })

  test("throws on an answer that isn't planned days (the dev server's index.html, say)", async () => {
    const fetchFn = vi.fn(() => Promise.resolve(new Response('<!doctype html>', { status: 200 })))
    await expect(fetchPlannedDays('2026-12-21', 2, fetchFn)).rejects.toThrow("the answer isn't a list of planned days")
    await expect(fetchPlannedDays('2026-12-21', 2, answering([{ date: '2026-12-21' }]))).rejects.toThrow("isn't a list")
  })
})

describe('isPlannedDay', () => {
  test('accepts a day with or without exercises', () => {
    expect(isPlannedDay(day)).toBe(true)
    expect(isPlannedDay({ date: '2026-12-22', week: 1, kind: 'rest' })).toBe(true)
  })

  test('rejects a day missing a field, or with a malformed exercise', () => {
    expect(isPlannedDay(null)).toBe(false)
    expect(isPlannedDay({ date: '2026-12-21', kind: 'build' })).toBe(false)
    expect(isPlannedDay({ ...day, exercises: [{ name: 'Bench', sets: '3', reps: 5 }] })).toBe(false)
  })
})

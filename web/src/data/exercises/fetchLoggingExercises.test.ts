import { afterEach, expect, test, vi } from 'vitest'
import type { LoggingExercise } from '../../../../core/src/logging/types'
import { fetchLoggingExercises } from './fetchLoggingExercises'

const exercises: LoggingExercise[] = [
  {
    _id: '11111111-1111-4111-8111-111111111111',
    name: 'Barbell bench press',
    lastSession: { date: '2026-12-14', lines: [{ sets: 3, reps: 10, weight: { amount: 50, unit: 'lbs' } }] }
  },
  { _id: '22222222-2222-4222-8222-222222222222', name: 'Pull-up' }
]

/**
 * A fetch that answers with this text.
 * @param text - The answer's body.
 * @param init - Its status.
 */
const answering = (text: string, init: ResponseInit = {}) => vi.fn(() => Promise.resolve(new Response(text, init)))

afterEach(() => { vi.unstubAllEnvs() })

test('loads the exercises', async () => {
  const fetchFn = answering(JSON.stringify(exercises))
  expect(await fetchLoggingExercises(fetchFn)).toEqual(exercises)
  expect(fetchFn).toHaveBeenCalledWith('/data/logging.json')
})

test("looks in the app's own folder", async () => {
  vi.stubEnv('BASE_URL', '/workout-planner/')
  const fetchFn = answering('[]')
  await fetchLoggingExercises(fetchFn)
  expect(fetchFn).toHaveBeenCalledWith('/workout-planner/data/logging.json')
})

test('throws when the file is missing', async () => {
  await expect(fetchLoggingExercises(answering('', { status: 404, statusText: 'Not Found' })))
    .rejects.toThrow("Couldn't load the exercises: Not Found")
  // The dev server answers a missing file with the page itself
  await expect(fetchLoggingExercises(answering('<!doctype html>'))).rejects.toThrow('data/logging.json is missing')
})

test("throws when an item isn't an exercise", async () => {
  await expect(fetchLoggingExercises(answering(JSON.stringify([...exercises, { name: 'Squat' }])))).rejects.toThrow("isn't a list of exercises")
})

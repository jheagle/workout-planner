import { afterEach, expect, test, vi } from 'vitest'
import { testShared } from '../../test/testShared'
import { fetchSharedData } from './fetchSharedData'

/**
 * A fetch that answers with this text.
 * @param text - The answer's body.
 * @param init - Its status.
 */
const answering = (text: string, init: ResponseInit = {}) => vi.fn(() => Promise.resolve(new Response(text, init)))

afterEach(() => { vi.unstubAllEnvs() })

test("loads the exercises and muscles from the app's own folder", async () => {
  const fetchFn = answering(JSON.stringify(testShared))
  expect(await fetchSharedData(fetchFn)).toEqual(testShared)
  expect(fetchFn).toHaveBeenCalledWith('/data/shared.json')
  vi.stubEnv('BASE_URL', '/workout-planner/')
  const inFolder = answering(JSON.stringify(testShared))
  await fetchSharedData(inFolder)
  expect(inFolder).toHaveBeenCalledWith('/workout-planner/data/shared.json')
})

test('throws when the file is missing', async () => {
  await expect(fetchSharedData(answering('', { status: 404, statusText: 'Not Found' }))).rejects.toThrow("Couldn't load the exercises: Not Found")
  // The dev server answers a missing file with the page itself
  await expect(fetchSharedData(answering('<!doctype html>'))).rejects.toThrow('data/shared.json is missing')
})

test.each([
  ['an exercise', { exercises: [{ name: 'Squat' }] }],
  ['a muscle', { muscles: [{ _id: 'x' }] }],
  ['equipment', { equipment: [{ _id: 'x' }] }],
  ['a link', { exerciseMuscle: [{ exercise_id: 'x', muscle_id: 'y', muscle_rank: '100' }] }],
  ['a kind of load', { loadKinds: { x: 'heavy' } }]
])('throws when %s is wrong', async (_, wrong) => {
  await expect(fetchSharedData(answering(JSON.stringify({ ...testShared, ...wrong })))).rejects.toThrow('damaged')
})

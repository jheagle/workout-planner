import { expect, test, vi } from 'vitest'
import type { ProgressData } from '../../../../core/src/progress/types'
import { fetchProgress } from './fetchProgress'

const progress: ProgressData = {
  unit: 'kg',
  bodyWeight: [{ date: '2026-01-01', amount: 74 }],
  lifts: [{ _id: '11111111-1111-4111-8111-111111111111', name: 'Squat', points: [{ date: '2026-01-05', amount: 100 }] }],
  activeDays: { lifting: ['2026-01-05'], other: [] },
  muscles: [{ name: 'Quadriceps', weeks: [{ week: '2026-01-05', sets: 3 }] }]
}

/**
 * A fetch that answers with this text.
 * @param text - The answer's body.
 * @param init - Its status.
 */
const answering = (text: string, init: ResponseInit = {}) => vi.fn(() => Promise.resolve(new Response(text, init)))

test("loads the progress from the app's folder", async () => {
  const fetchFn = answering(JSON.stringify(progress))
  expect(await fetchProgress(fetchFn)).toEqual(progress)
  expect(fetchFn).toHaveBeenCalledWith('/data/progress.json')
})

test('takes a lift with a new machine', async () => {
  const changed = { ...progress, lifts: progress.lifts.map(lift => ({ ...lift, newMachine: ['2026-01-05'] })) }
  expect(await fetchProgress(answering(JSON.stringify(changed)))).toEqual(changed)
})

test('throws when the file is missing', async () => {
  await expect(fetchProgress(answering('', { status: 404, statusText: 'Not Found' }))).rejects.toThrow("Couldn't load the progress: Not Found")
  // The dev server answers a missing file with the page itself
  await expect(fetchProgress(answering('<!doctype html>'))).rejects.toThrow('data/progress.json is missing')
})

test.each([
  ['the unit', { ...progress, unit: 'stone' }],
  ['a weigh-in', { ...progress, bodyWeight: [{ date: '2026-01-01', amount: '74' }] }],
  ['the days', { ...progress, activeDays: { lifting: ['2026-01-05'] } }],
  ['a muscle', { ...progress, muscles: [{ name: 'Quadriceps', weeks: [{ week: '2026-01-05' }] }] }],
  ['a lift', { ...progress, lifts: [{ name: 'Squat', points: [] }] }],
  ['a new machine', { ...progress, lifts: progress.lifts.map(lift => ({ ...lift, newMachine: '2026-01-05' })) }]
])('throws when %s is wrong', async (_, wrong) => {
  await expect(fetchProgress(answering(JSON.stringify(wrong)))).rejects.toThrow("isn't progress data")
})

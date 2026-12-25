import { expect, test } from 'vitest'
import { similarExercises } from './similarExercises.ts'

const [chest, triceps, quads] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()]
const exercise = (name: string, ...muscles: Array<[typeof chest, number]>) =>
  ({ _id: crypto.randomUUID(), name, muscles: muscles.map(([_id, rank]) => ({ _id, rank })) })

const bench = exercise('Bench press', [chest, 100], [triceps, 50])
const names = (list: Array<{ name: string }>) => list.map(({ name }) => name)

test('the most alike first, by which muscles and how much, and never the exercise itself', () => {
  const others = [
    exercise('Squat', [quads, 100]),
    exercise('Fly', [chest, 100]),
    exercise('Close grip press', [chest, 60], [triceps, 100]),
    exercise('Push-ups', [chest, 100], [triceps, 50]),
    exercise('Pushdown', [triceps, 100])
  ]
  expect(names(similarExercises(bench, [bench, ...others]))).toEqual(['Push-ups', 'Fly', 'Close grip press'])
})

test('one with no muscles known is like nothing, and nothing is like it', () => {
  const own = { _id: crypto.randomUUID(), name: 'My own' }
  expect(similarExercises(bench, [own])).toEqual([])
  expect(similarExercises(own, [bench, { ...own, _id: crypto.randomUUID() }])).toEqual([])
})

test('gives ten at most', () => {
  expect(similarExercises(bench, Array.from({ length: 15 }, () => exercise('Same', [chest, 100], [triceps, 50])))).toHaveLength(10)
})

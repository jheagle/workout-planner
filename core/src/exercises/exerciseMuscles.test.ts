import { expect, test } from 'vitest'
import { exerciseMuscles } from './exerciseMuscles.ts'

const [chest, triceps] = [crypto.randomUUID(), crypto.randomUUID()]

test('the main muscle gets whole sets, the others half', () => {
  expect(exerciseMuscles(chest, [triceps])).toEqual([{ _id: chest, rank: 100 }, { _id: triceps, rank: 50 }])
})

test('a muscle is there once, and none without a main one', () => {
  expect(exerciseMuscles(chest, [chest, triceps, triceps])).toHaveLength(2)
  expect(exerciseMuscles(undefined, [triceps])).toEqual([])
})

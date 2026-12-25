import { expect, test } from 'vitest'
import type { UUID } from '../records/types.ts'
import { filterExercises } from './filterExercises.ts'

const id = (name: string) => name as UUID
const [chest, abs, triceps, bar, bench] = ['chest', 'abs', 'triceps', 'bar', 'bench'].map(id) as [UUID, UUID, UUID, UUID, UUID]
const exercises = [
  { _id: id('Own') },
  { _id: id('Dips'), muscles: [{ _id: chest, rank: 60 }, { _id: triceps, rank: 100 }], equipment: [bench] },
  { _id: id('Bench press'), muscles: [{ _id: chest, rank: 100 }, { _id: triceps, rank: 50 }, { _id: abs, rank: 20 }], equipment: [bar, bench] },
  { _id: id('Plank'), muscles: [{ _id: abs, rank: 100 }], equipment: [] }
]
const names = (...args: Parameters<typeof filterExercises> extends [unknown, infer F] ? [F] : never) => filterExercises(exercises, args[0]).map(({ _id }) => _id)

test('with no filter, every exercise is there, in its order', () => {
  expect(filterExercises(exercises, {})).toEqual(exercises)
})

test('a muscle: the ones that work it most first, and not the ones that only brace with it', () => {
  expect(names({ muscles: [chest] })).toEqual(['Bench press', 'Dips'])
  expect(names({ muscles: [abs] })).toEqual(['Plank'])
  // All the parts of a muscle: its strongest part counts
  expect(names({ muscles: [chest, triceps] })).toEqual(['Dips', 'Bench press'])
})

test('equipment: with it, or with none at all; unknown is neither', () => {
  expect(names({ equipment: bench })).toEqual(['Dips', 'Bench press'])
  expect(names({ equipment: null })).toEqual(['Plank'])
})

test('both have to fit', () => {
  expect(names({ muscles: [triceps], equipment: bar })).toEqual(['Bench press'])
  expect(names({ muscles: [abs], equipment: bar })).toEqual([])
})

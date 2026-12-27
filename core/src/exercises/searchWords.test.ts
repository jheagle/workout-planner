import { expect, test } from 'vitest'
import type { Equipment, Muscle } from '../records/types.ts'
import { searchWords } from './searchWords.ts'

const id = (number: number): Muscle['_id'] => `00000000-0000-4000-8000-00000000000${String(number)}` as Muscle['_id']
const muscles: Muscle[] = [
  { _id: id(1), key: 'chest', name: 'Chest' }, { _id: id(2), key: 'chest_upper', name: 'Upper chest', parent_id: id(1) },
  { _id: id(3), key: 'triceps', name: 'Triceps' }
]
const equipment: Equipment[] = [{ _id: id(4), key: 'cable_machine', name: 'Cable machine' }, { _id: id(5), name: 'Bench' }]

test('the main muscles and the equipment, with what people call them', () => {
  const press = { muscles: [{ _id: id(2), rank: 90 }, { _id: id(3), rank: 60 }], equipment: [id(4)] }
  expect(searchWords(press, muscles, equipment)).toBe('Upper chest Chest chest pecs pectorals Cable machine functional trainer dual adjustable pulley crossover standing')
  // Nearly as hard as the one it works most
  expect(searchWords({ muscles: [{ _id: id(1), rank: 100 }, { _id: id(3), rank: 80 }] }, muscles, equipment)).toBe('Chest chest pecs pectorals Triceps arms')
})

test('equipment without a key has its name, and nothing known gives nothing', () => {
  expect(searchWords({ equipment: [id(5)] }, muscles, equipment)).toBe('Bench')
  expect(searchWords({}, muscles, equipment)).toBe('')
})

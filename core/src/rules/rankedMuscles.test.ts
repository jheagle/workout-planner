import { expect, test } from 'vitest'
import type { Muscle } from '../records/types.ts'
import { rankedMuscles } from './rankedMuscles.ts'

test('gives the regions of a split muscle, named after it, and the others as they are', () => {
  const chest: Muscle = { _id: '00000000-0000-4000-8000-000000000001', key: 'chest', name: 'Pectorals' }
  const upper: Muscle = { _id: '00000000-0000-4000-8000-000000000002', key: 'chest_upper', name: 'Upper chest', parent_id: chest._id }
  const biceps: Muscle = { _id: '00000000-0000-4000-8000-000000000003', key: 'biceps', name: 'Biceps', parent_id: '' as Muscle['_id'] }
  expect(rankedMuscles([chest, upper, biceps])).toEqual([
    { muscle: upper, name: 'Pectorals: Upper chest', group: 'Pectorals' },
    { muscle: biceps, name: 'Biceps', group: 'Biceps' }
  ])
})

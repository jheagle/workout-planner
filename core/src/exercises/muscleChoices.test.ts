import { expect, test } from 'vitest'
import type { UUID } from '../records/types.ts'
import { muscleChoices } from './muscleChoices.ts'

test('a muscle with parts counts for all of them, and its parts come right after it', () => {
  const [rear, traps, delts, front] = ['rear', 'traps', 'delts', 'front'].map(name => name as UUID) as [UUID, UUID, UUID, UUID]
  expect(muscleChoices([
    { _id: rear, key: 'rear', name: 'Rear deltoid', parent_id: delts },
    { _id: traps, key: 'traps', name: 'Trapezius' },
    { _id: delts, key: 'delts', name: 'Deltoids' },
    { _id: front, key: 'front', name: 'Front deltoid', parent_id: delts }
  ])).toEqual([
    { _id: delts, name: 'Deltoids', muscles: [delts, rear, front] },
    { _id: front, name: 'Deltoids: Front deltoid', muscles: [front] },
    { _id: rear, name: 'Deltoids: Rear deltoid', muscles: [rear] },
    { _id: traps, name: 'Trapezius', muscles: [traps] }
  ])
})

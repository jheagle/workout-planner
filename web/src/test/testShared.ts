import type { SharedData } from '../data/shared/types'
import { testEntry } from './testEntry'

const BENCH = testEntry().exercise_id
const CHEST = '44444444-4444-4444-8444-444444444444'

/** Shared data for tests: the bench press that testEntry logs, pull-ups, and the chest. */
export const testShared: SharedData = {
  exercises: [{ _id: BENCH, name: 'Bench Press' }, { _id: '22222222-2222-4222-8222-222222222222', name: 'Pull-ups' }],
  muscles: [{ _id: CHEST, key: 'chest', name: 'Chest' }],
  exerciseMuscle: [{ _id: '55555555-5555-4555-8555-555555555555', exercise_id: BENCH, muscle_id: CHEST, muscle_rank: 100 }],
  loadKinds: { '22222222-2222-4222-8222-222222222222': 'body' }
}

// @vitest-environment node
import { query, quote } from 'json-fs-query'
import { setUp } from 'test-filesystem'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createTestDatabase, seedRows } from '../test/testDatabase'
import { makeGetExercisesForMuscle } from './makeGetExercisesForMuscle'

const databasePath = 'exercises-for-muscle-test-database/'
setUp.setDefaults(databasePath)

beforeEach(() => setUp.beforeEach().then(() => createTestDatabase(databasePath, {
  ...seedRows,
  // A second Pectorals exercise at a smaller share of the work
  exercises: [...(seedRows.exercises ?? []), { name: 'Pec Fly', description: '' }],
  exercise_muscle: [
    ...(seedRows.exercise_muscle ?? []),
    { exercise_id: inserted => String(inserted.exercises?.find(row => row.name === 'Pec Fly')?._id), muscle_id: '11', muscle_rank: 50 }
  ]
})))
afterEach(setUp.afterEach)

describe('getExercisesForMuscle', () => {
  const getExercisesForMuscle = makeGetExercisesForMuscle({ query, quote })

  test('finds the exercises linked to a muscle, the biggest share of the work first', async () => {
    // Pectorals (_id 11): Bench Press at 100, Pec Fly at 50
    const exercises = await getExercisesForMuscle('11')
    expect(exercises.map(exercise => exercise.name)).toEqual(['Bench Press', 'Pec Fly'])
  })

  test('returns nothing for a muscle with no linked exercise yet', async () => {
    // Biceps: no exercise links it in the seed data
    expect(await getExercisesForMuscle('2')).toEqual([])
  })
})

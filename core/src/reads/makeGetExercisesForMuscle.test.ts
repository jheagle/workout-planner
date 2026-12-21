// @vitest-environment node
import { query, quote } from 'json-fs-query'
import { setUp } from 'test-filesystem'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { InsertedRows } from '../test/testDatabase.ts'
import { createTestDatabase, exercise, muscle, seedRows } from '../test/testDatabase.ts'
import { makeGetExercisesForMuscle } from './makeGetExercisesForMuscle.ts'

const databasePath = 'exercises-for-muscle-test-database/'
setUp.setDefaults(databasePath)

let inserted: InsertedRows = {}
const muscleId = (key: string) => muscle(key)(inserted)

beforeEach(() => setUp.beforeEach().then(async () => { inserted = await createTestDatabase(databasePath, {
  ...seedRows,
  // A second Pectorals exercise at a smaller share of the work
  exercises: [...(seedRows.exercises ?? []), { name: 'Pec Fly', description: '' }],
  exercise_muscle: [
    ...(seedRows.exercise_muscle ?? []),
    { exercise_id: exercise('Pec Fly'), muscle_id: muscle('chest'), muscle_rank: 50 }
  ]
}) }))
afterEach(setUp.afterEach)

describe('getExercisesForMuscle', () => {
  const getExercisesForMuscle = makeGetExercisesForMuscle({ query, quote })

  test('finds the exercises linked to a muscle, the biggest share of the work first', async () => {
    // Pectorals: Bench Press at 100, Pec Fly at 50
    const exercises = await getExercisesForMuscle(muscleId('chest'))
    expect(exercises.map(exercise => exercise.name)).toEqual(['Bench Press', 'Pec Fly'])
  })

  test('returns nothing for a muscle with no linked exercise yet', async () => {
    // Biceps: no exercise links it in the seed data
    expect(await getExercisesForMuscle(muscleId('biceps'))).toEqual([])
  })
})

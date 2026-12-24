import { expect, test } from 'vitest'
import { LONGEST_NAME, readExerciseName } from './readExerciseName.ts'

const pullUps = { name: 'Pull-ups' }

test('a new name, without the extra spaces', () => {
  expect(readExerciseName('  Zercher   squat ', [pullUps])).toEqual({ name: 'Zercher squat' })
})

test('a name that is there already gives that exercise, whatever the capitals', () => {
  expect(readExerciseName(' pull-UPS', [pullUps])).toEqual({ existing: pullUps })
})

test('says what is wrong with no name, or one too long', () => {
  expect(readExerciseName('  ', [])).toEqual({ problem: 'Type a name for the exercise.' })
  expect(readExerciseName('a'.repeat(LONGEST_NAME), [])).toHaveProperty('name')
  expect(readExerciseName('a'.repeat(LONGEST_NAME + 1), [])).toHaveProperty('problem')
})

import { expect, test } from 'vitest'
import { searchExercises } from './searchExercises.ts'

const exercises = [
  'Barbell bench press', "Captain's chair leg raises", 'Cable Fly', 'Dumbbell Incline Press', 'Dumbbell flys', 'Lat Pulldown',
  'Leg Press', 'Preacher Curl', 'Pull-ups', 'Push-ups', 'Romanian Deadlift', 'Seated leg curl'
].map(name => ({ name }))
const search = (text: string) => searchExercises(text, exercises).map(({ name }) => name)

test('with nothing typed, every exercise is there, in its order', () => {
  expect(searchExercises(' - ', exercises)).toEqual(exercises)
})

test.each([
  ['the start of a word', 'deadl', ['Romanian Deadlift']],
  ['words in any order', 'press leg', ['Leg Press']],
  ['every word has to fit', 'leg deadlift', []],
  ['no hyphen', 'pullup', ['Pull-ups']],
  ['a space for the hyphen', 'pull ups', ['Pull-ups']],
  ['one word typed as two', 'pull down', ['Lat Pulldown']],
  ['no apostrophe, and capitals', 'CAPTAINS', ["Captain's chair leg raises"]],
  ['an accent', 'románian', ['Romanian Deadlift']],
  ['a whole word before the start of one', 'fly', ['Cable Fly', 'Dumbbell flys']],
  ['a letter missing', 'dumbell incline', ['Dumbbell Incline Press']],
  ['two letters swapped', 'benhc', ['Barbell bench press']],
  ['a wrong letter, half typed', 'preech', ['Preacher Curl']],
  ['no typos in a short word', 'lag', []],
  ['no lookalikes for a word typed right', 'press', ['Barbell bench press', 'Dumbbell Incline Press', 'Leg Press']],
  ['nothing like it', 'swimming', []]
])('%s: %s', (_, text, names) => {
  expect(search(text)).toEqual(names)
})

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
  ['nothing like it', 'swimming', []],
  ['the wide letters of a Chinese keyboard', 'ｐｕｌｌ－ｕｐ', ['Pull-ups']],
  ['a wide space', 'leg　press', ['Leg Press']],
  ['a Chinese character left before a space', '普 pull-up', ['Pull-ups']],
  ['a Chinese character left against the word', '普pull-up', ['Pull-ups']],
  ['only Chinese characters', '引体向上', []]
])('%s: %s', (_, text, names) => {
  expect(search(text)).toEqual(names)
})

const about = [
  { name: 'Barbell bench press', searchWords: 'Pectorals chest pecs Barbell' },
  { name: 'Cable Fly', searchWords: 'Pectorals chest pecs Cable machine functional trainer' },
  { name: 'Cable Rows', searchWords: 'Latissimus Dorsi back lats Cable machine functional trainer' },
  { name: 'Chest Press', searchWords: 'Pectorals chest pecs Machine' }
]

test.each([
  ['a word of the name and one about it', 'cable chest', ['Cable Fly']],
  ['the name comes first', 'chest', ['Chest Press', 'Barbell bench press', 'Cable Fly']],
  ['the start of a word about it', 'functional tr', ['Cable Fly', 'Cable Rows']],
  ['a typo in one', 'chesst', ['Chest Press', 'Barbell bench press', 'Cable Fly']],
  ['every word still has to fit', 'cable legs', []]
])('with search words, %s: %s', (_, text, names) => {
  expect(searchExercises(text, about).map(({ name }) => name)).toEqual(names)
})

test('Chinese characters count when a name has them', () => {
  const own = [...exercises, { name: '引体 pull' }]
  expect(searchExercises('引体 pull', own)).toEqual([{ name: '引体 pull' }])
  expect(searchExercises('普 pull', own)).toEqual([])
})

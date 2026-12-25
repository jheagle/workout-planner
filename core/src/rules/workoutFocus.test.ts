import { expect, test } from 'vitest'
import type { ExerciseMuscle, Muscle, UUID } from '../records/types.ts'
import { workoutFocus } from './workoutFocus.ts'

const id = (name: string): UUID => `${name}-0-0-0-0`
const muscles: Muscle[] = ['quads', 'glutes', 'hamstrings', 'chest', 'lats', 'delts', 'triceps', 'abs'].map(key => ({ _id: id(key), key, name: key }))
muscles.push({ _id: id('glute_max'), key: 'glute_max', name: 'Gluteus maximus', parent_id: id('glutes') })
const works: Record<string, Record<string, number>> = {
  squat: { quads: 100, glute_max: 80, abs: 20 }, curl: { hamstrings: 100 }, bench: { chest: 100, triceps: 50 },
  row: { lats: 90 }, press: { delts: 100, triceps: 60 }, dip: { triceps: 100 }, plank: { abs: 100 }
}
const links = Object.entries(works).flatMap(([exercise, ranks]) => Object.entries(ranks).map(([muscle, muscle_rank]): ExerciseMuscle => ({
  _id: id(exercise + muscle), exercise_id: id(exercise), muscle_id: id(muscle), muscle_rank
})))
const focus = (sets: Record<string, number>) => workoutFocus(Object.entries(sets).map(([name, count]) => ({ exercise_id: id(name), sets: count })), muscles, links)

test('names the one or two areas most sets are for, the most first', () => {
  expect(focus({ squat: 3, curl: 3 })).toEqual(['legs', 'glutes'])
  expect(focus({ curl: 9, plank: 2 })).toEqual(['legs'])
  expect(focus({ row: 3, bench: 4 })).toEqual(['chest', 'back'])
  expect(focus({ plank: 3 })).toEqual(['core'])
})

test('says which half of the body, or all of it, when it is spread out', () => {
  expect(focus({ bench: 3, press: 3, dip: 3, plank: 2 })).toBe('upper')
  expect(focus({ squat: 3, plank: 3 })).toBe('lower')
  expect(focus({ squat: 3, bench: 3, row: 3 })).toBe('full')
})

test("doesn't guess when too many exercises have no known muscles", () => {
  expect(focus({ mine: 3 })).toBeUndefined()
  expect(focus({ squat: 3, mine: 2 })).toBeUndefined()
  expect(focus({ curl: 9, mine: 1 })).toEqual(['legs'])
  expect(focus({})).toBeUndefined()
})

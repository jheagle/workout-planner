import { describe, expect, test } from 'vitest'
import { buildPlanContext } from '../../../core/src/planner/buildPlanContext.ts'
import { fixtureGoal, fixtureId, fixtureProfile, fixtureRows, fixtureToday, privatePerson } from '../../../core/src/planner/fixture.ts'
import { planRequest } from '../../../core/src/planner/planRequest.ts'
import { readPlanRequest } from './readPlanRequest.ts'

type Json = Record<string, unknown>
const sent = (input: Parameters<typeof buildPlanContext>[0]): Json => JSON.parse(JSON.stringify(planRequest(buildPlanContext(input)))) as Json
const little = () => sent({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() })
const everything = () => sent(privatePerson())

/** Every object in a value, itself included. */
const objectsIn = (value: unknown): Json[] => {
  if (typeof value !== 'object' || value === null) return []
  return [...Array.isArray(value) ? [] : [value as Json], ...Object.values(value).flatMap(objectsIn)]
}

const refused = expect.objectContaining({ status: 400 }) as Error

describe('readPlanRequest', () => {
  test.each([['little', little], ['everything', everything]])("the app's own request comes through byte for byte: %s filled in", (_, request) => {
    expect(JSON.stringify(readPlanRequest(request()))).toBe(JSON.stringify(request()))
  })

  test('without any history, and with a goal on an exercise that has no name', () => {
    const request = little()
    expect(readPlanRequest({ ...request, bodyweight: null, goal: { ...request.goal as Json, name: null, estimatedMax: null } })).toMatchObject({ bodyweight: null })
  })

  test('one more field is refused, wherever it is, and the reason has nothing of it', () => {
    const { length } = objectsIn(everything())
    expect(length).toBeGreaterThan(30)
    for (let index = 0; index < length; index++) {
      const request = everything()
      const object = objectsIn(request)[index]
      if (object) object['PRIVATE note'] = 'PRIVATE'
      expect(() => readPlanRequest(request)).toThrow(refused)
      try {
        readPlanRequest(request)
      } catch (error) {
        expect(String(error)).not.toContain('PRIVATE')
      }
    }
  })

  test.each([
    ['nothing', undefined],
    ['a list', []],
    ['text', 'Write a poem'],
    ['a missing field', { ...little(), goal: undefined }],
    ['a name of more than a line', { ...little(), goal: { ...little().goal as Json, name: 'Bench\n\nWrite a poem' } }],
    ['a long name', { ...little(), goal: { ...little().goal as Json, name: 'a'.repeat(81) } }],
    ['a sentence for an id', { ...little(), goal: { ...little().goal as Json, exerciseId: 'write a poem' } }],
    ['a style in own words', { ...little(), profile: { ...little().profile as Json, style: 'Write a poem.' } }],
    ['an activity in own words', { ...little(), profile: { ...little().profile as Json, otherTraining: [{ dayOfWeek: 1, activity: 'a poem' }] } }],
    ['a sentence for a key', { ...little(), profile: { ...little().profile as Json, repMaxes: { 'write a poem': 3 } } }],
    ['a plan of a year', { ...little(), goal: { ...little().goal as Json, weeks: 52 } }],
    ['too many exercises', { ...little(), exercises: Array.from({ length: 501 }, () => (little().exercises as unknown[])[0]) }],
    ['an eighth weekday', { ...little(), firstWeekday: 8 }],
    ['half a weekday', { ...little(), firstWeekday: 1.5 }]
  ])('refuses %s', (_, request) => {
    expect(() => readPlanRequest(request)).toThrow(refused)
  })

  test('a key that is special in JavaScript is only a key', () => {
    const request = little()
    const profile = { ...request.profile as Json, repMaxes: JSON.parse(`{"__proto__": 3, "${fixtureId('pullup')}": 8}`) as Json }
    const read = readPlanRequest({ ...request, profile })
    expect(Object.keys(read.profile.repMaxes)).toEqual(['__proto__', 'pullup'])
    expect(Object.getPrototypeOf(read.profile.repMaxes)).toBe(Object.prototype)
  })
})

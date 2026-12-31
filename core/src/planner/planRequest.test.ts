import { describe, expect, test } from 'vitest'
import { buildPlanContext } from './buildPlanContext.ts'
import { fixtureGoal, fixtureId, fixtureProfile, fixtureRows, privatePerson } from './fixture.ts'
import { planRequest } from './planRequest.ts'
import type { PlanContext } from './types.ts'

/**
 * Every field a plan request may have. Adding one means it leaves the person's device for the model provider: check it
 * against D6 in tm doc WP/security-design first, and the privacy policy after.
 */
const ALLOWED_FIELDS = [
  'bodyweight.amount', 'bodyweight.unit',
  'exercises[].addedEquipment',
  'exercises[].addedLoad.max', 'exercises[].addedLoad.min', 'exercises[].addedLoad.step', 'exercises[].addedLoad.unit',
  'exercises[].equipment[]',
  'exercises[].estimatedMax', 'exercises[].estimatedMax.amount', 'exercises[].estimatedMax.unit',
  'exercises[].id',
  'exercises[].last', 'exercises[].last.reps', 'exercises[].last.sets', 'exercises[].last.weeksAgo',
  'exercises[].last.weight', 'exercises[].last.weight.amount', 'exercises[].last.weight.unit',
  'exercises[].load', 'exercises[].load.assisted', 'exercises[].load.max', 'exercises[].load.min', 'exercises[].load.step', 'exercises[].load.unit',
  'exercises[].loadedEquipment',
  'exercises[].muscles[].groupId', 'exercises[].muscles[].muscleId', 'exercises[].muscles[].name', 'exercises[].muscles[].share',
  'exercises[].name',
  'exercises[].startingPoint.reps', 'exercises[].startingPoint.weight.amount', 'exercises[].startingPoint.weight.unit',
  'firstWeekday',
  'goal.estimatedMax.amount', 'goal.estimatedMax.unit', 'goal.exerciseId', 'goal.name', 'goal.reps',
  'goal.targetMax.amount', 'goal.targetMax.unit', 'goal.weeks', 'goal.weight.amount', 'goal.weight.unit',
  'musclePriority[].muscleId', 'musclePriority[].name', 'musclePriority[].needsPriority', 'musclePriority[].weeklySets', 'musclePriority[].weeksSinceLastWorked',
  'profile.daysPerWeek', 'profile.firstExercise', 'profile.minDaysPerMuscle', 'profile.mustInclude[]',
  'profile.otherTraining[].activity', 'profile.otherTraining[].dayOfWeek', 'profile.prefer[]', 'profile.repMaxes.pullup',
  'profile.sessionMinutes', 'profile.setsPerExercise.max', 'profile.setsPerExercise.min', 'profile.style', 'profile.trainingDays[]', 'profile.unit',
  'schedule[].kind', 'schedule[].maxRisePercent', 'schedule[].week'
].sort()

const fieldsOf = (value: unknown, path = ''): string[] => {
  if (Array.isArray(value)) return value.flatMap((item: unknown) => fieldsOf(item, `${path}[]`))
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, item]) => fieldsOf(item, path ? `${path}.${key}` : key))
  return [path]
}

const contextOf = (input: Parameters<typeof buildPlanContext>[0]): PlanContext => ({ ...buildPlanContext(input), ...{ note: 'PRIVATE' } })
const sent = (context: PlanContext) => JSON.parse(JSON.stringify(planRequest(context))) as ReturnType<typeof planRequest>

describe('planRequest', () => {
  test('has the allowed fields and no others, for a person who filled in everything', () => {
    expect([...new Set(fieldsOf(sent(contextOf(privatePerson()))))].sort()).toEqual(ALLOWED_FIELDS)
  })

  test('nothing private, no date, no height, no no-go, and no cut or bulk', () => {
    const text = JSON.stringify(planRequest(contextOf(privatePerson())))
    expect(text).not.toContain('PRIVATE')
    expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}/)
    expect(text).not.toContain('177')
    expect(text).not.toContain('no-go')
    expect(text).not.toMatch(/"cut"|"bulk"|phase/)
  })

  test('what the model does get: weeks instead of dates, a label for a person\'s own exercise, how fast weights may rise', () => {
    const request = sent(contextOf(privatePerson()))
    expect(request.exercises.find(({ id }) => id === fixtureId('bench'))?.last).toEqual({ weeksAgo: 0, sets: 3, reps: 5, weight: { amount: 165, unit: 'lbs' } })
    expect(request.exercises.find(({ id }) => id === fixtureId('mine'))).toMatchObject({ name: 'custom exercise 1', muscles: [{ name: 'Quadriceps' }], load: { min: 10, step: 10, max: 200 } })
    expect(request.schedule).toEqual([
      { week: 1, kind: 'build', maxRisePercent: 5 }, { week: 2, kind: 'build', maxRisePercent: 5 },
      { week: 3, kind: 'taper', maxRisePercent: 5 }, { week: 4, kind: 'test', maxRisePercent: 5 }
    ])
    expect(request.profile).toMatchObject({ style: 'Full body every session.', mustInclude: ['pullup'], prefer: ['squat'], otherTraining: [{ dayOfWeek: 6, activity: 'run' }] })
  })

  test.each([['2026-12-07', 1], ['2026-12-03', 4], ['2026-12-06', 7]] as const)('a plan from %s says its weeks start on weekday %i, and not the date', (startDate, weekday) => {
    const input = privatePerson()
    const request = sent(contextOf({ ...input, goal: { ...input.goal, startDate } }))
    expect(request.firstWeekday).toBe(weekday)
    expect(JSON.stringify(request)).not.toContain(startDate)
  })

  test('a goal on the person\'s own exercise is labelled too', () => {
    const input = privatePerson()
    const request = sent(contextOf({ ...input, goal: { ...input.goal, exerciseId: fixtureId('mine') } }))
    expect(request.goal.name).toBe('custom exercise 1')
  })

  test('a last session some weeks back, and a person with little filled in', () => {
    const input = { goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: new Date(2026, 11, 16) }
    const request = sent(contextOf(input))
    expect(request.exercises.find(({ id }) => id === fixtureId('bench'))?.last?.weeksAgo).toBe(3)
    expect(request.bodyweight).toBe(null)
    expect(request.profile.style).toBe('')
  })
})

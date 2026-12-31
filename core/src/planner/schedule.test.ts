import { describe, expect, test } from 'vitest'
import type { Phase, TrainingPhase } from '../gym/types.ts'
import { buildSchedule } from './buildSchedule.ts'
import { phaseOn } from './phaseOn.ts'
import { planStart } from './planStart.ts'
import { reachableMax } from './reachableMax.ts'

const today = new Date(2026, 10, 26) // a Thursday
const kinds = (weeks: number, deloadEvery?: number | null) =>
  buildSchedule({ weeks, profile: deloadEvery === undefined ? {} : { deloadEvery }, today }).map(week => week.kind)

describe('planStart', () => {
  test('is the first training day after today, never today', () => {
    expect(planStart(today, undefined, [1, 4])).toBe('2026-11-30')
    expect(planStart(today, undefined, [4])).toBe('2026-12-03')
    expect(planStart(new Date(2026, 10, 29, 21, 30), undefined, [1, 4])).toBe('2026-11-30') // late on a Sunday
  })

  test('is tomorrow when any day will do', () => {
    expect(planStart(today)).toBe('2026-11-27')
    expect(planStart(today, undefined, [])).toBe('2026-11-27')
  })

  test('is the day they picked, whichever it is', () => {
    expect(planStart(today, '2026-12-05', [1, 4])).toBe('2026-12-05')
  })
})

test('phaseOn: the phase covering a date, both ends included; maintain outside them', () => {
  const phases: TrainingPhase[] = [{ phase: 'cut', from: '2027-03-01', to: '2027-06-30' }, { phase: 'bulk', from: '2027-08-01' }]
  expect(phaseOn(phases, '2027-03-01')).toBe('cut')
  expect(phaseOn(phases, '2027-06-30')).toBe('cut')
  expect(phaseOn(phases, '2028-01-01')).toBe('bulk') // no end: runs on
  expect(phaseOn(phases, '2027-07-15')).toBe('maintain')
  expect(phaseOn(undefined, '2027-07-15')).toBe('maintain')
})

describe('buildSchedule', () => {
  test('the last week tests the goal, the one before is the taper', () => {
    expect(kinds(4)).toEqual(['build', 'build', 'taper', 'test'])
  })

  test('a lighter week every 4th week by default, none in the last three weeks', () => {
    expect(kinds(8)).toEqual(['build', 'build', 'build', 'lighter', 'build', 'build', 'taper', 'test'])
    // Week 8 would be lighter, but it's two weeks before the test: the taper is enough
    expect(kinds(10)).toEqual(['build', 'build', 'build', 'lighter', 'build', 'build', 'build', 'build', 'taper', 'test'])
    expect(kinds(12).filter(kind => kind === 'lighter')).toHaveLength(2)
  })

  test('deloadEvery sets the rhythm; 0 or null turns lighter weeks off', () => {
    expect(kinds(6, 3)).toEqual(['build', 'build', 'lighter', 'build', 'taper', 'test'])
    expect(kinds(8, 0)).not.toContain('lighter')
    expect(kinds(8, null)).not.toContain('lighter')
  })

  test('each week starts on the same weekday, across a daylight-saving change, in the phase of that day', () => {
    const phases: TrainingPhase[] = [{ phase: 'bulk', from: '2026-08-01', to: '2027-02-28' }, { phase: 'cut', from: '2027-03-01' }]
    const schedule = buildSchedule({ weeks: 6, profile: { phases, trainingDays: [1, 3] }, today: new Date(2027, 1, 10) })
    expect(schedule.map(week => week.startDate)).toEqual(['2027-02-15', '2027-02-22', '2027-03-01', '2027-03-08', '2027-03-15', '2027-03-22'])
    expect(schedule.map(week => week.phase)).toEqual(['bulk', 'bulk', 'cut', 'cut', 'cut', 'cut'])
  })

  test('no weeks for a goal without a valid length', () => {
    for (const weeks of [0, -1, 2.5, NaN]) expect(kinds(weeks)).toEqual([])
  })
})

test("reachableMax: each week adds its phase's gain", () => {
  const weeks = (...phases: Phase[]) => phases.map(phase => ({ phase }))
  expect(reachableMax(200, weeks('bulk', 'bulk', 'bulk', 'bulk'))).toBeCloseTo(220)
  expect(reachableMax(200, weeks('maintain', 'maintain', 'cut', 'cut'))).toBeCloseTo(210)
})

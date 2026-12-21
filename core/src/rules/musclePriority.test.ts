import { describe, expect, test } from 'vitest'
<<<<<<< HEAD
import { musclePriority } from './musclePriority'
import type { Muscle, MuscleByExercise, MuscleId, MusclePriorityStat, UUID, Workout, WorkoutWithMuscles } from '../records/types'
import type { DateString } from '../dates/types'
=======
import { musclePriority } from './musclePriority.ts'
import type { Muscle, MuscleByExercise, MuscleId, MusclePriorityStat, UUID, Workout, WorkoutWithMuscles } from '../records/types.ts'
import type { DateString } from '../dates/types.ts'
>>>>>>> main

const makeUUID = (): UUID => crypto.randomUUID()

/**
 * A muscle with a new id, keyed by its name.
 * @param name - The muscle's name.
 */
const muscle = (name: string): Muscle => ({ _id: makeUUID(), key: name.toLowerCase(), name, alias: '', image: '' })

/**
 * A muscle's link to an exercise: its share of the work, out of 100.
 * @param worked - The muscle the exercise works.
 * @param rank - Its share of the work.
 */
const muscleByExercise = (worked: Muscle, rank = 100): MuscleByExercise => ({ _id: worked._id, rank })

/**
 * A logged workout for a new exercise, carrying the muscles it works.
 * @param date - The day it was logged.
 * @param muscles - The muscles it works, with their shares.
 * @param more - Any other workout fields, such as sets.
 */
const workout = (date: DateString, muscles: MuscleByExercise[], more: Partial<Workout> = {}): WorkoutWithMuscles =>
  ({ _id: makeUUID(), exercise_id: makeUUID(), date, muscles, ...more })

/**
 * The stat for one muscle, failing the test when there is none.
 * @param stats - musclePriority's result.
 * @param id - The muscle to find.
 */
const statFor = (stats: MusclePriorityStat[], id: MuscleId): MusclePriorityStat => {
  const stat = stats.find(row => row.muscleId === id)
  if (!stat) throw new Error(`No stat for muscle ${id}`)
  return stat
}

describe('musclePriority', () => {
  // Built from local parts: only the local date of "today" counts, so this holds in any timezone
  const today = new Date(2024, 5, 10, 12, 0)

  test('a muscle split into regions is ranked by its regions, named after the muscle', () => {
    const pectorals = muscle('Pectorals')
    const upperChest: Muscle = { ...muscle('Upper chest'), parent_id: pectorals._id }
    const biceps = muscle('Biceps')
    const workouts = [workout('2024-06-09', [muscleByExercise(upperChest)])]
    const result = musclePriority([pectorals, upperChest, biceps], workouts, today)
    expect(result.map(row => [row.muscleId, row.name, row.daysSinceLastWorked])).toEqual([
      [biceps._id, 'Biceps', Infinity],
      [upperChest._id, 'Pectorals: Upper chest', 1]
    ])
  })

  test('a muscle with no workout history at all needs priority, with no days-since value', () => {
    expect(musclePriority([muscle('Chest')], [], today)).toMatchObject([
      { daysSinceLastWorked: Infinity, timesWorkedThisWeek: 0, needsPriority: true }
    ])
  })

  test('a muscle worked today, still under the weekly target, is recovering: no priority yet', () => {
    const chest = muscle('Chest')
    const workouts = [workout('2024-06-10', [muscleByExercise(chest)])]
    expect(musclePriority([chest], workouts, today)).toMatchObject([
      { daysSinceLastWorked: 0, timesWorkedThisWeek: 1, weeklySets: 1, needsPriority: false }
    ])
  })

  test('a muscle worked on two distinct days this week, most recently today, does not need priority', () => {
    const chest = muscle('Chest')
    const workouts = [
      workout('2024-06-10', [muscleByExercise(chest)]),
      workout('2024-06-08', [muscleByExercise(chest)])
    ]
    expect(musclePriority([chest], workouts, today)).toMatchObject([
      { timesWorkedThisWeek: 2, needsPriority: false }
    ])
  })

  test('three sets logged on the same day count as one day worked, not three', () => {
    const chest = muscle('Chest')
    const workouts = [
      workout('2024-06-10', [muscleByExercise(chest)]),
      workout('2024-06-10', [muscleByExercise(chest)]),
      workout('2024-06-10', [muscleByExercise(chest)]),
      workout('2024-06-08', [muscleByExercise(chest)])
    ]
    expect(musclePriority([chest], workouts, today)).toMatchObject([
      { timesWorkedThisWeek: 2, needsPriority: false }
    ])
  })

  test('a muscle last worked within the recovery window, but already met this week\'s target, does not need priority', () => {
    const chest = muscle('Chest')
    const workouts = [
      workout('2024-06-09', [muscleByExercise(chest)]),
      workout('2024-06-06', [muscleByExercise(chest)])
    ]
    expect(musclePriority([chest], workouts, today)).toMatchObject([
      { daysSinceLastWorked: 1, needsPriority: false }
    ])
  })

  test('a muscle past its recovery window and under the weekly target needs priority', () => {
    const chest = muscle('Chest')
    const workouts = [
      workout('2024-06-05', [muscleByExercise(chest)]),
      workout('2024-06-04', [muscleByExercise(chest)])
    ]
    expect(musclePriority([chest], workouts, today)).toMatchObject([
      { daysSinceLastWorked: 5, weeklySets: 2, needsPriority: true }
    ])
  })

  test('a recovered muscle that already has its weekly weighted sets doesn\'t need priority', () => {
    const chest = muscle('Chest')
    const workouts = [
      workout('2024-06-05', [muscleByExercise(chest)], { sets: 6 }),
      workout('2024-06-04', [muscleByExercise(chest)], { sets: 4 })
    ]
    expect(musclePriority([chest], workouts, today)).toMatchObject([
      { weeklySets: 10, needsPriority: false }
    ])
  })

  test('work counts as sets times the muscle\'s share: 3 sets at 50% is 1.5 weighted sets', () => {
    const chest = muscle('Chest')
    const frontDelt = muscle('Front deltoid')
    const workouts = [workout('2024-06-05', [muscleByExercise(chest), muscleByExercise(frontDelt, 50)], { sets: 3 })]
    const result = musclePriority([chest, frontDelt], workouts, today)
    expect(statFor(result, chest._id).weeklySets).toBe(3)
    expect(statFor(result, frontDelt._id).weeklySets).toBe(1.5)
  })

  test('a day with less than one weighted set doesn\'t count as worked (no reset of recovery), but its sets still count', () => {
    const grip = muscle('Grip')
    const workouts = [
      workout('2024-06-09', [muscleByExercise(grip, 30)], { sets: 1 }),
      workout('2024-06-05', [muscleByExercise(grip)], { sets: 3 })
    ]
    expect(musclePriority([grip], workouts, today)).toMatchObject([
      { daysSinceLastWorked: 5, timesWorkedThisWeek: 1, weeklySets: 3.3, needsPriority: true }
    ])
  })

  test('the weekly target can be changed', () => {
    const chest = muscle('Chest')
    const workouts = [workout('2024-06-05', [muscleByExercise(chest)], { sets: 6 })]
    expect(musclePriority([chest], workouts, today, { weeklyTarget: 5 })).toMatchObject([
      { weeklyTarget: 5, needsPriority: false }
    ])
  })

  test('counts calendar days: late in the evening, yesterday\'s workout is 1 day ago, not 2 (dates used to be UTC midnight)', () => {
    const chest = muscle('Chest')
    const lateEvening = new Date(2024, 5, 10, 23, 30)
    expect(musclePriority([chest], [workout('2024-06-09', [muscleByExercise(chest)])], lateEvening)).toMatchObject([
      { daysSinceLastWorked: 1 }
    ])
  })

  test('counts calendar days: just after midnight, yesterday\'s workout is 1 day ago, not 0', () => {
    const chest = muscle('Chest')
    const justAfterMidnight = new Date(2024, 5, 10, 0, 5)
    expect(musclePriority([chest], [workout('2024-06-09', [muscleByExercise(chest)])], justAfterMidnight)).toMatchObject([
      { daysSinceLastWorked: 1 }
    ])
  })

  test('this week means the last 7 calendar days, today included', () => {
    const chest = muscle('Chest')
    const workouts = [
      workout('2024-06-03', [muscleByExercise(chest)]),
      workout('2024-06-02', [muscleByExercise(chest)])
    ]
    expect(musclePriority([chest], workouts, new Date(2024, 5, 10, 23, 30))).toMatchObject([
      { timesWorkedThisWeek: 1 }
    ])
  })

  test('a workout dated after today is ignored: no negative days-since, not counted this week', () => {
    const chest = muscle('Chest')
    const workouts = [
      workout('2024-06-12', [muscleByExercise(chest)]),
      workout('2024-06-08', [muscleByExercise(chest)])
    ]
    expect(musclePriority([chest], workouts, today)).toMatchObject([
      { daysSinceLastWorked: 2, timesWorkedThisWeek: 1, weeklySets: 1 }
    ])
  })

  test('a muscle only worked after today counts as never worked', () => {
    const chest = muscle('Chest')
    expect(musclePriority([chest], [workout('2024-06-11', [muscleByExercise(chest)])], today)).toMatchObject([
      { daysSinceLastWorked: Infinity, timesWorkedThisWeek: 0 }
    ])
  })

  test('one workout can carry multiple muscles (a compound exercise), crediting all of them', () => {
    const chest = muscle('Chest')
    const triceps = muscle('Triceps')
    const workouts = [workout('2024-06-10', [muscleByExercise(chest), muscleByExercise(triceps)])]
    const result = musclePriority([chest, triceps], workouts, today)
    expect(statFor(result, chest._id).daysSinceLastWorked).toBe(0)
    expect(statFor(result, triceps._id).daysSinceLastWorked).toBe(0)
  })

  test('sorts muscles that need priority first, the biggest shortfall first, then the longest since worked', () => {
    const neverWorked = muscle('NeverWorked')
    const workedLongAgo = muscle('WorkedLongAgo')
    const workedToday = muscle('WorkedToday')
    const workouts = [
      workout('2024-05-01', [muscleByExercise(workedLongAgo)]),
      workout('2024-06-10', [muscleByExercise(workedToday)]),
      workout('2024-06-08', [muscleByExercise(workedToday)])
    ]
    expect(musclePriority([neverWorked, workedLongAgo, workedToday], workouts, today)).toMatchObject([
      { name: 'NeverWorked' },
      { name: 'WorkedLongAgo' },
      { name: 'WorkedToday', needsPriority: false }
    ])
  })
})

import type { ReactNode } from 'react'
import { kabobCase, titleCase } from 'si-funciona'
import type { WorkoutWithExercise } from './types'
import type { NumericString } from '../../../core/src/utilities/types'
import type { WeightUnit } from '../../../core/src/units/types'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { formatSet } from './format/formatSet'
import NextWorkouts from '../plan/NextWorkouts'
import type { WorkoutType } from '../../../core/src/records/workoutTypes'

type WeightedSet = {
  order: number,
  reps: number,
  weight: NumericString | null,
  unit: WeightUnit | null
}

type TimedSet = {
  order: number,
  seconds: number
}

type ExerciseSet = WeightedSet | TimedSet

type ExerciseSets = ExerciseSet[]

type CompletedWorkoutsByType = Partial<Record<WorkoutType, WorkoutWithExercise[]>>

const formatSets = (completedWorkout: WorkoutWithExercise): ExerciseSets => {
  const setCount: number = completedWorkout.sets ?? 1
  let sets: ExerciseSets = []
  for (let i = 0; i < setCount; ++i) {
    if (completedWorkout.reps) {
      // need a better way to get the weight and reps, or seconds for each set
      sets.push({
        order: i,
        reps: completedWorkout.reps,
        weight: completedWorkout.weight ?? null,
        unit: completedWorkout.unit ?? null,
      })
      continue
    }
    sets.push({
      order: i,
      seconds: completedWorkout.seconds ?? 1
    })
  }
  return sets
}

function TodayWorkout(type: string, completedWorkout: WorkoutWithExercise): ReactNode {
  const exerciseName = completedWorkout.exercise.name
  const headingId: string = `heading-${kabobCase(type)}-${kabobCase(exerciseName)}`
  const preferredUnit = readPreferredUnit()
  const heading: string = titleCase(exerciseName)
  const workoutSets: ExerciseSets = formatSets(completedWorkout)
  return <article aria-labelledby={headingId}>
    <h3 id={headingId}>{heading}</h3>
    <dl>
      {workoutSets.map(
        (exerciseSet: ExerciseSet): ReactNode => <div key={exerciseSet.order}>
          <dt>Set {exerciseSet.order}</dt>
          <dd>formatSet(exerciseSet, preferredUnit)</dd>
        </div>
      )}
    </dl>
  </article>
}

function TodayWorkouts(type: string, completedWorkouts: WorkoutWithExercise[] = []): ReactNode {
  return <div>
    {completedWorkouts.map()}
  </div>
}

export default function WorkoutGroups(): ReactNode {
  // Use this type until we support different types
  const defaultType: WorkoutType = 'string'
  const workoutTypes: WorkoutType[] = [defaultType]
  // Get the Types that the user would regularly want to see based on their focus groups
  const userFocusTypes: WorkoutType[] = [defaultType]
  const addWorkoutType: WorkoutType[] = workoutTypes.filter((workoutType: WorkoutType) => !userFocusTypes.includes(workoutType))
  // make some data here to test, later load it for real
  const completedWorkouts: WorkoutWithExercise[] = [
    {
      _id: 1,
      exercise_id: 1,
      reps: 10,
      sets: 3,
      order: 1,
      date: '2026-12-23',
      weight: '150',
      unit: 'lbs',
      type: defaultType,
      exercise: {
        _id: 1,
        name: 'Bench Press'
      }
    }
  ]

  const completedWorkoutsByType: CompletedWorkoutsByType = Object.groupBy(
    completedWorkouts.toSorted((a, b) => a.order - b.order),
    (workout) => workout.type ?? defaultType
  ) ?? {}
  // Add group on select when we have more types. Create event listener
  return <div>
    {addWorkoutType.length &&
      <fieldset>
        <label htmlFor='add-workout-group'>Add workout group</label>
        <select id='add-workout-group'>
          {addWorkoutType.map((workoutType: WorkoutType) => <option key={kabobCase(workoutType)}>{titleCase(workoutType)}</option>)}
        </select>
      </fieldset>
    }
    {Object.keys(completedWorkoutsByType).map((workoutType: WorkoutType): ReactNode => {
      const completedWorkouts: WorkoutWithExercise[] = completedWorkoutsByType[workoutType] ?? []
      const typeKey = kabobCase(workoutType)
      const headingId: string = `heading-${typeKey}`
      const heading: string = titleCase(workoutType)
      return <section aria-labelledby={headingId} key={typeKey}>
        <h2 id={headingId}>{heading}</h2>
        {TodayWorkouts(workoutType, completedWorkouts)}
      </section>
    })}
  </div>
}
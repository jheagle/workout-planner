import type { PastWorkout } from '../logging/pastWorkouts.ts'
import { countSets } from '../logging/countSets.ts'
import { isSameSet } from '../logging/isSameSet.ts'
import { oneSet } from '../logging/oneSet.ts'
import type { LoggedLine } from '../logging/types.ts'
import type { ExerciseId, PlannedExercise } from '../records/types.ts'
import { workoutWeight } from '../units/workoutWeight.ts'

/** An exercise to do today, from the plan or from a workout to do again. */
export type ExerciseToDo = {
  exercise_id: ExerciseId,
  name: string,
  /** What it's done with, when the name doesn't say so (unsaidEquipment). */
  equipment?: string,
  /** What to do of it, in order. Never empty. */
  lines: LoggedLine[]
}

/** A planned day's exercises: each is one line. */
export const plannedToDo = (exercises: readonly PlannedExercise[]): ExerciseToDo[] => exercises.map(exercise => ({
  exercise_id: exercise.exercise_id,
  name: exercise.name,
  ...(exercise.equipment ? { equipment: exercise.equipment } : {}),
  lines: [{ sets: exercise.sets, reps: exercise.reps, weight: workoutWeight(exercise) }]
}))

/** The same sets after each other as one line, without the reps in reserve: those were about that day. */
const joinLines = (lines: readonly LoggedLine[]): LoggedLine[] => lines.reduce<LoggedLine[]>((joined, line) => {
  const set = oneSet(line)
  const last = joined.at(-1)
  return last && isSameSet(last, set)
    ? [...joined.slice(0, -1), { ...last, sets: countSets([last, line]) }]
    : [...joined, { ...set, sets: countSets([line]) }]
}, [])

/**
 * A past workout's exercises, to do the same again.
 * @param workout - The day.
 * @param names - The exercises' names. One that's gone from the list is left out.
 */
export const againToDo = ({ exercises }: PastWorkout, names: ReadonlyMap<ExerciseId, string>): ExerciseToDo[] =>
  exercises.flatMap(({ exercise_id, lines }) => {
    const name = names.get(exercise_id)
    return name === undefined ? [] : [{ exercise_id, name, lines: joinLines(lines) }]
  })

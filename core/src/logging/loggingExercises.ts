import type { EquipmentId, Exercise, ExerciseEquipment, ExerciseId, ExerciseMuscle, MuscleByExercise, Workout } from '../records/types.ts'
import { lastSessions } from './lastSessions.ts'
import type { LoggingExercise } from './types.ts'

/**
 * What the logging screen needs to work with no connection: every exercise by name, each with its last session.
 * Notes and descriptions are left out: the screen doesn't show them.
 * @param exercises - every exercise
 * @param workouts - every logged workout
 * @param links - which muscles each exercise works, and how much
 * @param equipmentLinks - what each exercise is done with
 * @returns the exercises in name order
 */
export const loggingExercises = (exercises: Exercise[], workouts: Workout[], links: ExerciseMuscle[] = [], equipmentLinks: ExerciseEquipment[] = []): LoggingExercise[] => {
  const sessions = lastSessions(workouts)
  const muscles = new Map<ExerciseId, MuscleByExercise[]>()
  for (const { exercise_id, muscle_id, muscle_rank } of links) {
    muscles.set(exercise_id, [...muscles.get(exercise_id) ?? [], { _id: muscle_id, rank: muscle_rank }])
  }
  const equipment = new Map<ExerciseId, EquipmentId[]>()
  for (const { exercise_id, equipment_id } of equipmentLinks) {
    equipment.set(exercise_id, [...equipment.get(exercise_id) ?? [], equipment_id])
  }
  return exercises
    .map(({ _id, name }) => {
      const lastSession = sessions.get(_id)
      const works = muscles.get(_id)
      const uses = equipment.get(_id)
      return { _id, name, ...(works ? { muscles: works } : {}), ...(uses ? { equipment: uses } : {}), ...(lastSession ? { lastSession } : {}) }
    })
    .toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
}

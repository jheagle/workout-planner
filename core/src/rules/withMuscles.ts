import type { ExerciseId, ExerciseMuscle, MuscleByExercise, Workout, WorkoutWithMuscles } from '../records/types.ts'

/**
 * Workouts with the muscles their exercises work, as musclePriority needs them.
 * @param workouts - Any workouts.
 * @param links - Which muscles each exercise works, and how much (0-100).
 */
export const withMuscles = (workouts: Workout[], links: ExerciseMuscle[]): WorkoutWithMuscles[] => {
  const byExercise = new Map<ExerciseId, MuscleByExercise[]>()
  for (const { exercise_id, muscle_id, muscle_rank } of links) {
    byExercise.set(exercise_id, [...byExercise.get(exercise_id) ?? [], { _id: muscle_id, rank: muscle_rank }])
  }
  return workouts.map(workout => ({ ...workout, muscles: byExercise.get(workout.exercise_id) ?? [] }))
}

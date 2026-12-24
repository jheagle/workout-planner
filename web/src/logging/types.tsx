import type { Exercise, Workout } from '../../../core/src/records/types'

export type WorkoutWithExercise = Workout & {
    exercise: Exercise
}

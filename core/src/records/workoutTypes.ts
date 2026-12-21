/** The kinds of workout that can be logged. A day's entries of one type are shown together. */
export const workoutTypes = ['strength'] as const

export type WorkoutType = typeof workoutTypes[number]

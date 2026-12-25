import type { EquipmentId, ExerciseId, MuscleByExercise, MuscleId } from '../records/types.ts'

/** Below this, a muscle only helps along: abs that brace in a deadlift don't make it an exercise for abs. */
const LEAST_RANK = 50

export type ExerciseFilter = {
  /** Works any of these: a muscle, or all the parts of one. Without it, any muscle. */
  muscles?: readonly MuscleId[] | undefined,
  /** Done with this; null for no equipment at all. Without it, any. */
  equipment?: EquipmentId | null | undefined
}

type Filterable = { _id: ExerciseId, muscles?: MuscleByExercise[], equipment?: EquipmentId[] }

/**
 * The exercises for a muscle, with some equipment, or both.
 * @param exercises - One whose muscles or equipment aren't known doesn't fit a filter on them.
 * @param filter - What to keep.
 * @returns The ones that fit: with a muscle, those that work it most first. Otherwise they stay in the order given.
 */
export const filterExercises = <T extends Filterable>(exercises: readonly T[], { muscles, equipment }: ExerciseFilter): T[] => {
  const rankOf = (exercise: T): number => Math.max(0, ...(exercise.muscles ?? []).filter(({ _id }) => muscles?.includes(_id)).map(({ rank }) => rank))
  const fits = exercises.filter(exercise =>
    equipment === undefined || (equipment === null ? exercise.equipment?.length === 0 : exercise.equipment?.includes(equipment)))
  return muscles
    ? fits.filter(exercise => rankOf(exercise) >= LEAST_RANK).toSorted((a, b) => rankOf(b) - rankOf(a))
    : fits
}

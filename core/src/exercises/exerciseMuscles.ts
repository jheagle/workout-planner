import type { MuscleByExercise, MuscleId } from '../records/types.ts'

/** The main muscle gets the whole set. */
const MAIN_RANK = 100
/** The others get half, about what they get in the shared exercises. */
const OTHER_RANK = 50

/**
 * The muscles picked for an exercise, with how much it works each.
 * @param main - The one it works most. Without it, none are known.
 * @param others - The ones that help. The main one doesn't count again.
 */
export const exerciseMuscles = (main: MuscleId | undefined, others: readonly MuscleId[]): MuscleByExercise[] => main
  ? [{ _id: main, rank: MAIN_RANK }, ...[...new Set(others)].filter(_id => _id !== main).map(_id => ({ _id, rank: OTHER_RANK }))]
  : []

import type { ExerciseId, MuscleByExercise } from '../records/types.ts'

/** Below this, two exercises share too little work: a leg extension and a squat are just above it. */
const LEAST_ALIKE = 0.4
const MOST = 10

type WithMuscles = { _id: ExerciseId, muscles?: MuscleByExercise[] }

/** How much of the two exercises' work is the same: 1 for the same muscles worked as much, 0 for none in common. */
const alikeness = (a: readonly MuscleByExercise[], b: readonly MuscleByExercise[]): number => {
  const [ranksA, ranksB] = [a, b].map(muscles => new Map(muscles.map(({ _id, rank }) => [_id, rank]))) as [Map<string, number>, Map<string, number>]
  let shared = 0
  let all = 0
  for (const muscle of new Set([...ranksA.keys(), ...ranksB.keys()])) {
    const ranks = [ranksA.get(muscle) ?? 0, ranksB.get(muscle) ?? 0]
    shared += Math.min(...ranks)
    all += Math.max(...ranks)
  }
  return all === 0 ? 0 : shared / all
}

/**
 * The exercises that work about the same muscles, about as much: what to do when the equipment is taken.
 * @param exercise - The one to replace.
 * @param exercises - Every exercise. Ones with no muscles known are never similar.
 * @returns The most alike first, 10 at most; ones that are equally alike stay in the order given.
 */
export const similarExercises = <T extends WithMuscles>(exercise: WithMuscles, exercises: readonly T[]): T[] => exercises
  .filter(({ _id }) => _id !== exercise._id)
  .map(other => ({ other, alike: alikeness(exercise.muscles ?? [], other.muscles ?? []) }))
  .filter(({ alike }) => alike >= LEAST_ALIKE)
  .toSorted((a, b) => b.alike - a.alike)
  .slice(0, MOST)
  .map(({ other }) => other)

import type { ExerciseMuscle, Muscle, MuscleId, PlannedExercise, WorkoutFocus, WorkoutFocusArea } from '../records/types.ts'

/** The area of each main muscle, by its key. The parts of a muscle count for their main one. */
const AREAS: Readonly<Record<string, WorkoutFocusArea>> = {
  quads: 'legs', hamstrings: 'legs', calves: 'legs', adductors: 'legs', hip_flexors: 'legs', glutes: 'glutes',
  chest: 'chest', lats: 'back', traps: 'back', rhomboids: 'back', erector_spinae: 'back', delts: 'shoulders', rotator_cuff: 'shoulders',
  biceps: 'arms', triceps: 'arms', brachialis: 'arms', forearms: 'arms', abs: 'core', obliques: 'core'
}
const LOWER: readonly WorkoutFocusArea[] = ['legs', 'glutes']
/** How hard an exercise works an area, next to the one it works most, to be for that area too. */
const MAIN = 0.8
/** The part of the sets that one or two areas need to be named, and that needs to have known muscles. */
const MOST = 0.75

/**
 * What a workout is mostly for, in a word or two.
 * @param exercises - With their sets.
 * @param muscles - Every muscle.
 * @param links - Which muscles each exercise works, and how much (0-100).
 * @returns The one or two areas most of the sets are for, the most first; or else which half of the body, or all of
 * it. Nothing when the muscles of too many exercises aren't known.
 */
export const workoutFocus = (exercises: Pick<PlannedExercise, 'exercise_id' | 'sets'>[], muscles: Muscle[], links: ExerciseMuscle[]): WorkoutFocus | undefined => {
  const byId = new Map(muscles.map(muscle => [muscle._id, muscle]))
  const areaOf = (id: MuscleId): WorkoutFocusArea | undefined => {
    const muscle = byId.get(id)
    return muscle && (muscle.parent_id ? areaOf(muscle.parent_id) : AREAS[muscle.key])
  }
  const setsByArea = new Map<WorkoutFocusArea, number>()
  let known = 0
  for (const { exercise_id, sets } of exercises) {
    const worked = links.filter(link => link.exercise_id === exercise_id)
    const hardest = Math.max(...worked.map(({ muscle_rank }) => muscle_rank))
    const areas = new Set(worked.filter(({ muscle_rank }) => muscle_rank >= hardest * MAIN).flatMap(({ muscle_id }) => areaOf(muscle_id) ?? []))
    if (areas.size > 0) known += sets
    for (const area of areas) setsByArea.set(area, (setsByArea.get(area) ?? 0) + sets)
  }
  const total = exercises.reduce((sum, { sets }) => sum + sets, 0)
  if (known === 0 || known < total * MOST) return undefined

  const sorted = [...setsByArea].toSorted(([, a], [, b]) => b - a)
  const all = sorted.reduce((sum, [, sets]) => sum + sets, 0)
  const [first, second] = sorted
  if (first && first[1] >= all * MOST) return [first[0]]
  if (first && second && first[1] + second[1] >= all * MOST) return [first[0], second[0]]
  // Core work goes with any day
  const halves = new Set(sorted.filter(([area]) => area !== 'core').map(([area]) => LOWER.includes(area) ? 'lower' : 'upper'))
  return halves.size === 1 ? [...halves][0] : 'full'
}

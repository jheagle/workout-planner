import type { Equipment, EquipmentId, Muscle, MuscleByExercise, MuscleId } from '../records/types.ts'

/** What else people call a muscle, by its key. A part of a muscle has its main one's too. In English, like the names. */
const MUSCLE_WORDS: Readonly<Record<string, string>> = {
  abs: 'abs abdominals core stomach', obliques: 'abs core sides', chest: 'chest pecs pectorals', delts: 'shoulders delts deltoids', rotator_cuff: 'shoulders',
  lats: 'back lats latissimus dorsi', traps: 'back traps trapezius', rhomboids: 'back', erector_spinae: 'lower back erector spinae', biceps: 'arms', triceps: 'arms',
  brachialis: 'arms biceps', forearms: 'arms wrist grip', glutes: 'butt bum glutes', quads: 'legs thighs quads quadriceps',
  hamstrings: 'legs thighs hamstrings', adductors: 'legs inner thighs groin', hip_flexors: 'hips', calves: 'legs calf'
}
/** What else equipment is called, by its key, and the words on it: a cable machine's signs say "Standing Chest". */
const EQUIPMENT_WORDS: Readonly<Record<string, string>> = {
  cable_machine: 'functional trainer dual adjustable pulley crossover standing', dumbbells: 'free weights', barbell: 'free weights'
}
/** How hard an exercise works a muscle, next to the one it works most, to be found by it. */
const MAIN = 0.8

type Searchable = { muscles?: readonly MuscleByExercise[], equipment?: readonly EquipmentId[] }

/**
 * More words to find an exercise by than its name: the muscles it's mostly for and what it's done with, by their names
 * and by what people call them. So "cable chest" finds "Cable Fly".
 * @param exercise - With its muscles and equipment, where they're known.
 * @param muscles - Every muscle.
 * @param equipment - Everything exercises are done with.
 */
export const searchWords = (exercise: Searchable, muscles: readonly Muscle[], equipment: readonly Equipment[]): string => {
  const muscleWords = (id: MuscleId | undefined): string[] => {
    const muscle = muscles.find(({ _id }) => _id === id)
    return muscle ? [muscle.name, MUSCLE_WORDS[muscle.key] ?? '', ...muscleWords(muscle.parent_id)] : []
  }
  const worked = exercise.muscles ?? []
  const hardest = Math.max(...worked.map(({ rank }) => rank))
  return [
    ...worked.filter(({ rank }) => rank >= hardest * MAIN).flatMap(({ _id }) => muscleWords(_id)),
    ...equipment.filter(({ _id }) => exercise.equipment?.includes(_id)).flatMap(({ key = '', name }) => [name, EQUIPMENT_WORDS[key] ?? ''])
  ].filter(Boolean).join(' ')
}

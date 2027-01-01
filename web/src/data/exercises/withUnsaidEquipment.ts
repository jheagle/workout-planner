import { unsaidEquipment } from '../../../../core/src/exercises/unsaidEquipment'
import type { ExerciseId } from '../../../../core/src/records/types'
import type { SharedData } from '../shared/types'

/** Exercises of a plan or a workout, each with what it's done with when its name doesn't say so: "Machine". */
export const withUnsaidEquipment = <Listed extends { exercise_id: ExerciseId, name: string }>(
  exercises: readonly Listed[],
  { equipment, exerciseEquipment }: Pick<SharedData, 'equipment' | 'exerciseEquipment'>
): Array<Listed & { equipment?: string }> => exercises.map(exercise => {
  const used = new Set(exerciseEquipment.flatMap(link => link.exercise_id === exercise.exercise_id ? link.equipment_id : []))
  const unsaid = unsaidEquipment(exercise.name, equipment.filter(({ _id }) => used.has(_id)))
  return unsaid.length ? { ...exercise, equipment: unsaid.map(({ name }) => name).join(', ') } : exercise
})

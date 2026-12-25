import { muscleChoices } from '../../../../core/src/exercises/muscleChoices'
import type { MuscleChoice } from '../../../../core/src/exercises/muscleChoices'
import type { Equipment } from '../../../../core/src/records/types'
import { fetchSharedData } from '../shared/fetchSharedData'

/** What the exercise list can be filtered by. */
export type ExerciseFilters = { muscles: MuscleChoice[], equipment: Equipment[] }

/**
 * The muscles and the equipment to filter the exercises by, each in name order.
 * @throws When the shared data can't be read.
 */
export const readExerciseFilters = async (): Promise<ExerciseFilters> => {
  const { muscles, equipment } = await fetchSharedData()
  return { muscles: muscleChoices(muscles), equipment }
}

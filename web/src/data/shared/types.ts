import type { LoadKind } from '../../../../core/src/progress/types'
import type { Exercise, ExerciseMuscle, Muscle } from '../../../../core/src/records/types'

/** What everyone's app has in common, in data/shared.json. Nothing in it is about a person. */
export type SharedData = {
  /** In name order */
  exercises: Exercise[],
  muscles: Muscle[],
  exerciseMuscle: ExerciseMuscle[],
  /** The exercises whose logged weight isn't the whole load, by _id */
  loadKinds: Record<string, LoadKind>
}

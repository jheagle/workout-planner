import { addDays } from '../../../../core/src/dates/addDays'
import type { DateString } from '../../../../core/src/dates/types'
import type { EquipmentKey } from '../../../../core/src/gym/types'
import type { LoggingExercise } from '../../../../core/src/logging/types'
import { canBeGoal } from '../../../../core/src/planAnswers/canBeGoal'
import { hasRecentLift } from '../../../../core/src/planAnswers/hasRecentLift'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import type { PlanAnswers } from '../../../../core/src/planAnswers/types'
import type { ExerciseId, Workout } from '../../../../core/src/records/types'
import { groupBy } from '../../../../core/src/utilities/groupBy'
import type { ExerciseFilters } from '../exercises/readExerciseFilters'
import { readExerciseFilters } from '../exercises/readExerciseFilters'
import { readLoggingExercises } from '../exercises/readLoggingExercises'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'
import { readMadePlan } from './readMadePlan'
import { readPlanAnswers } from './readPlanAnswers'

const MOST_LOGGED = 5

/** What the questions before a first plan are asked with. */
export type QuestionData = {
  answers: PlanAnswers,
  /** The plan that waits for their choice, if one was made. */
  madePlan: MadePlan | null,
  /** Every exercise a plan can have, in name order: not the user's own, like in readPlanContext. */
  exercises: LoggingExercise[],
  /** Those that can be a goal. The ones logged most are in both lists, the most logged first. */
  lifts: { most: LoggingExercise[], all: LoggingExercise[] },
  filters: ExerciseFilters,
  /** The one that the most exercises need first. */
  equipment: Array<{ key: EquipmentKey, name: string }>,
  needsOf: (id: ExerciseId) => EquipmentKey[],
  /** Whether the log says what they lift now. */
  isLogged: (id: ExerciseId) => boolean,
  /** Their weight is known from a weigh-in, so it isn't asked. */
  hasWeighIn: boolean
}

/** @throws When the exercises or the user's data can't be read. */
export const readQuestionData = async (today: DateString): Promise<QuestionData> => {
  // Today's sets count as the last time too
  const [shared, store, everyExercise, filters] = await Promise.all([fetchSharedData(), userStore(), readLoggingExercises(addDays(today, 1)), readExerciseFilters()])
  const sharedIds = new Set(shared.exercises.map(({ _id }) => _id))
  const exercises = everyExercise.filter(({ _id }) => sharedIds.has(_id))
  const workouts = store.read('workouts') as Workout[]

  const keys = new Map(shared.equipment.map(({ _id, key }) => [_id, key]))
  const links = groupBy(shared.exerciseEquipment, ({ exercise_id }) => exercise_id)
  const needsOf = (id: ExerciseId): EquipmentKey[] => (links.get(id) ?? []).flatMap(({ equipment_id }) => keys.get(equipment_id) ?? [])
  const uses = groupBy(shared.exerciseEquipment, ({ equipment_id }) => equipment_id)

  const sets = groupBy(workouts, ({ exercise_id }) => exercise_id)
  const timesLogged = ({ _id }: LoggingExercise): number => sets.get(_id)?.length ?? 0
  const all = exercises.filter(({ _id }) => canBeGoal(needsOf(_id)))
  return {
    answers: readPlanAnswers(store),
    madePlan: readMadePlan(store),
    exercises,
    lifts: { most: all.filter(lift => timesLogged(lift) > 0).toSorted((a, b) => timesLogged(b) - timesLogged(a)).slice(0, MOST_LOGGED), all },
    filters,
    equipment: shared.equipment
      .toSorted((a, b) => (uses.get(b._id)?.length ?? 0) - (uses.get(a._id)?.length ?? 0))
      .flatMap(({ key, name }) => key ? [{ key, name }] : []),
    needsOf,
    isLogged: id => hasRecentLift(id, workouts, today),
    hasWeighIn: store.read('body_weights').length > 0
  }
}

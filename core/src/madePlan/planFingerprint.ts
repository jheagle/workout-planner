import { canonicalJson } from '../changes/canonicalJson.ts'
import type { DateString } from '../dates/types.ts'
import type { PlanAnswers } from '../planAnswers/types.ts'
import type { BodyWeight, Workout } from '../records/types.ts'
import type { WeightUnit } from '../units/types.ts'
import { hashText } from '../utilities/hashText.ts'

type Options = {
  answers: PlanAnswers,
  unit: WeightUnit,
  /** Only a day they picked. The usual one moves along with today, and that alone is no reason for a new plan. */
  startDate?: DateString | undefined,
  workouts: Workout[],
  bodyWeights: BodyWeight[]
}

const byId = <Item extends { _id: string }>(items: Item[]): Item[] => items.toSorted((first, second) => first._id < second._id ? -1 : 1)

/**
 * What a plan is made from, as one short text: the answers and everything they logged. The same one means that asking again
 * would only cost money. It's a hash, so it says nothing about them.
 */
export const planFingerprint = ({ answers, unit, startDate, workouts, bodyWeights }: Options): Promise<string> =>
  hashText(canonicalJson({ answers, unit, startDate, workouts: byId(workouts), bodyWeights: byId(bodyWeights) }))

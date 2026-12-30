import type { DateString } from '../dates/types.ts'
import type { EquipmentKey, GymEquipment, SetWeight } from '../gym/types.ts'
import type { Goal } from '../planner/types.ts'
import type { ExerciseId, UUID } from '../records/types.ts'

/** What someone says they can lift, for a lift their log says nothing about. */
export type StatedLift = {
  exerciseId: ExerciseId,
  weight: SetWeight,
  reps: number,
  /** The day they said it. It counts as long as a workout from that day would. */
  date: DateString
}

/**
 * What someone answered to the questions before their first plan (WP/screens, First plan). Each is there once it was
 * answered, so they can stop halfway and come back. Undefined is not answered, or cleared.
 */
export type PlanAnswers = {
  goal?: Omit<Goal, 'startDate'> | undefined,
  liftNow?: StatedLift | undefined,
  /** The weekdays to train on, 1 (Monday) to 7 (Sunday). */
  trainingDays?: number[] | undefined,
  sessionMinutes?: number | undefined,
  /** What there is to train with, by key. An empty one: nothing at all. */
  equipment?: Partial<Record<EquipmentKey, GymEquipment>> | undefined,
  /** Exercises that are never in a plan. */
  avoid?: ExerciseId[] | undefined,
  /** For when there are no weigh-ins. */
  bodyweight?: SetWeight | undefined
}

/** Their one record is the same on each of a person's devices, so the latest answers win. */
export const PLAN_ANSWERS_ID: UUID = '7c1f5a52-3a0e-4d0b-9a57-5d6f0c1b8e21'

/** The longest session to plan for. */
export const MAX_SESSION_MINUTES = 240

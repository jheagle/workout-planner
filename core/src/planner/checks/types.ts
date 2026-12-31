import type { EquipmentKey, SetWeight } from '../../gym/types.ts'
import type { ContextExercise, PlanContext } from '../types.ts'

/** One exercise of a day, as a model proposes it. */
export type ProposedExercise = {
  /** A model can make one up, so it isn't always an exercise's. */
  exerciseId: string,
  /** What the weight is on. Null for a bodyweight exercise. */
  equipmentId: EquipmentKey | null,
  sets: number,
  reps: number,
  weight: SetWeight | null
}

export type ProposedDay = {
  /** 1 (Monday) to 7 (Sunday). */
  dayOfWeek: number,
  exercises: ProposedExercise[]
}

export type ProposedWeek = {
  /** Counts from 1. */
  week: number,
  days: ProposedDay[]
}

/** A plan as a model proposes it: the right shape (isPlan), but not checked. Saving it gives its days their dates. */
export type ProposedPlan = { summary: string, weeks: ProposedWeek[] }

export type PlanError = {
  /** The field: weeks[1].days[0].exercises[2].weight. Empty for the plan as a whole. */
  path: string,
  message: string
}

/** Where something is in the plan. */
type Place = {
  path: string,
  weekIndex: number,
  /** Counts from 1 on the plan's first day (dayNumberOf). Week 2 starts on day 8, whichever weekday that is. */
  dayNumber: number
}

export type PlacedDay = Place & { day: ProposedDay }

export type PlacedExercise = Place & { item: ProposedExercise, exercise: ContextExercise }

/** A plan laid out flat, so every rule is a simple loop. */
export type PlanLayout = {
  weeks: ProposedWeek[],
  days: PlacedDay[],
  /** Those that are in the context: most rules only look at these. */
  items: PlacedExercise[],
  /** Those that aren't. exercisesAreKnown reports them, once. */
  unknown: Array<Place & { item: ProposedExercise }>
}

/** One thing a plan must do. Gives what's wrong, or nothing. */
export type PlanRule = (layout: PlanLayout, context: PlanContext) => PlanError[]

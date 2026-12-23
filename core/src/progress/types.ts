import type { DateString } from '../dates/types.ts'
import type { ExerciseId } from '../records/types.ts'
import type { WeightUnit } from '../units/types.ts'

/** One point of a chart: an amount on a day, in the unit the series was asked for. */
export type ProgressPoint = { date: DateString, amount: number }

/**
 * What a logged weight means for a lift:
 * - weight: it is the whole load (a bench press)
 * - body: it is added to the body's weight, or there is none (pull-ups, dips)
 * - assisted: it is a counterweight that helps, so less is harder (an assisted pull-up machine)
 */
export type LoadKind = 'weight' | 'body' | 'assisted'

/** A stretch of days with body weight going one way. */
export type WeightPhase = { kind: 'bulk' | 'cut', from: DateString, to: DateString }

/**
 * One lift over time: its best estimated one-rep max of each day. newMachine has the days it was first done on another
 * machine, if any: the same number means something else there, so the points before and after don't compare.
 */
export type LiftSeries = { _id: ExerciseId, name: string, points: ProgressPoint[], newMachine?: DateString[] }

/** The days with lifting, and with anything else, each in date order. */
export type ActiveDays = { lifting: DateString[], other: DateString[] }

/** How many days of a week, by its Monday, had lifting, and how many had only something else. */
export type TrainingWeek = { week: DateString, lifting: number, otherOnly: number }

/** A muscle's weighted sets in the weeks it was worked, each week by its Monday. */
export type MuscleWeeks = { name: string, weeks: Array<{ week: DateString, sets: number }> }

/** What the progress charts show, all in one unit. */
export type ProgressData = { unit: WeightUnit, bodyWeight: ProgressPoint[], lifts: LiftSeries[], activeDays: ActiveDays, muscles: MuscleWeeks[] }

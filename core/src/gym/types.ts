import type { DateString } from '../dates/types.ts'
import type { ExerciseId } from '../records/types.ts'
import type { Weight, WeightUnit } from '../units/types.ts'

/** A weight there is one of. */
export type SetWeight = NonNullable<Weight>

/** An equipment's readable key: barbell, cable_machine (WP-60). */
export type EquipmentKey = string

/**
 * The weights a piece of equipment can be set to: min, min + step, min + 2 x step, ... up to max. A barbell with a 45 lb
 * bar and 2.5 lb plates is min 45, step 5 (one plate a side).
 */
export type LoadSteps = {
  unit: WeightUnit,
  min: number,
  step: number,
  /** None: no limit. */
  max?: number,
  /** Small weights that go on top (a 5 lb dial). Listed, but plans don't use them yet. */
  addOns?: number[],
  /** The weight is a counterweight that helps (an assisted pull-up machine), so less is harder. */
  assisted?: boolean
}

/** Equipment with no weight of its own: a bench, a pull-up bar. */
export type Unloaded = { [Field in keyof LoadSteps]?: never }

export type GymEquipment = LoadSteps | Unloaded

/** One exercise's own machine, where its weights differ from its equipment's. */
export type Machine = LoadSteps & {
  /** What it counts as: machine, cable_machine. */
  equipment: EquipmentKey,
  /** For people. It can be the person's own words, so a model never gets it. */
  name: string
}

/** The weights an exercise can be done with, and the machine's name when it has its own. */
export type Load = LoadSteps & { name?: string }

export type Phase = 'bulk' | 'maintain' | 'cut'

/** From one date to another, both included. Without an end it runs on. */
export type TrainingPhase = { phase: Phase, from: DateString, to?: DateString }

/** The gym a plan is built for, and the days and time there are to train. */
export type GymProfile = {
  /** What plans are shown in. */
  unit: WeightUnit,
  /** Most training days in a week. */
  daysPerWeek: number,
  /** The only weekdays to train on, 1 (Monday) to 7 (Sunday). Without it, any day. */
  trainingDays?: number[],
  /** The longest session. */
  sessionMinutes: number,
  /** How the person trains, in the app's fixed words (PLAN_STYLES). */
  style?: string[],
  /** Sets an exercise may have. Without it, the general limits. */
  setsPerExercise?: { min: number, max: number },
  /** Days a week that every muscle group is worked, also in a lighter or taper week. Not in the test week. */
  minDaysPerMuscle?: number,
  /** What every session starts with. */
  firstExercise?: ExerciseId,
  /** Other training on fixed weekdays (a 'run'). Its muscles aren't worked hard that day or the day before. */
  otherTraining?: Array<{ dayOfWeek: number, activity: string }>,
  /** The most reps in one set of a bodyweight exercise. Plans stay within it. */
  repMaxes?: Partial<Record<ExerciseId, number>>,
  machines?: Partial<Record<ExerciseId, Machine>>,
  /** The first day of each change to another machine. For the progress charts: plans don't read it. */
  machineChanges?: Partial<Record<ExerciseId, DateString[]>>,
  /** Weight that can go on a bodyweight exercise (a dip belt). It's done with it or without it. */
  addedWeight?: Partial<Record<ExerciseId, Machine>>,
  /** An assisted exercise, and the bodyweight exercise it helps with. */
  assistedVersions?: Partial<Record<ExerciseId, ExerciseId>>,
  /** For when there are no weigh-ins. */
  bodyweight?: Weight,
  height?: { amount: number, unit: 'cm' | 'in' } | null,
  /** What the gym has. What's missing, it doesn't have. */
  equipment: Partial<Record<EquipmentKey, GymEquipment>>,
  mustInclude?: ExerciseId[],
  /** Never in a plan. */
  avoid?: ExerciseId[],
  /** Picked over others for the same muscles. Advice for the model, not a check. */
  prefer?: ExerciseId[],
  /** A lighter week every this many weeks. Without it, DEFAULT_DELOAD_EVERY; 0 or null for none. */
  deloadEvery?: number | null,
  /** A date outside all of them is maintain. */
  phases?: TrainingPhase[]
}

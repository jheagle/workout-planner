import type { DateString } from '../dates/types.ts'
import type { EquipmentKey, GymProfile, Load, Phase, SetWeight } from '../gym/types.ts'
import type { BodyWeight, DayKind, Equipment, Exercise, ExerciseEquipment, ExerciseId, Muscle, MuscleLink, Workout } from '../records/types.ts'

/** One week of a plan, decided by code before a model fills it in (buildSchedule). */
export type ScheduleWeek = {
  /** Counts from 1. */
  week: number,
  /** Its first day: any weekday, the same one for every week of a plan. */
  startDate: DateString,
  phase: Phase,
  kind: DayKind
}

/** A strength goal on one exercise: this weight for this many reps, at the end of this many weeks. */
export type Goal = {
  exerciseId: ExerciseId,
  weight: SetWeight,
  reps: number,
  weeks: number,
  /** The plan's first day. Without it, the first training day after today. */
  startDate?: DateString
}

/** Every record a plan is built from. */
export type PlanRows = {
  muscles: Muscle[],
  equipment: Equipment[],
  exercises: Exercise[],
  exerciseMuscle: MuscleLink[],
  exerciseEquipment: ExerciseEquipment[],
  workouts: Workout[],
  bodyWeights?: BodyWeight[]
}

/** A muscle or its group by its readable key (chest_upper), never by id: the model and the checks use these. */
export type ContextMuscle = {
  muscleId: string,
  /** The muscle it's part of, or itself. */
  groupId: string,
  name: string,
  /** Of the work, 0-100. */
  share: number
}

/** The last time an exercise was done. */
export type LastSession = { date: DateString, sets: number | null, reps: number | null, weight: SetWeight | null }

/** Where an assisted exercise starts: the counterweight for about this many hard reps. */
export type StartingPoint = { reps: number, weight: SetWeight }

export type ContextExercise = {
  id: ExerciseId,
  name: string,
  /** The person made it, so its name is theirs: a model never gets it. */
  custom?: true,
  /** What it needs. The gym has all of it. */
  equipment: EquipmentKey[],
  /** The one that takes the weight. */
  loadedEquipment: EquipmentKey | null,
  /** Null for a bodyweight exercise. */
  load: Load | null,
  /** The biggest share first. */
  muscles: ContextMuscle[],
  last: LastSession | null,
  /**
   * In the profile's unit. Null on an assisted machine. For a bodyweight exercise with a rep max or added weight in the
   * profile, it's of bodyweight plus what was added.
   */
  estimatedMax: SetWeight | null,
  /** What takes added weight on a bodyweight exercise (dip_belt). */
  addedEquipment?: EquipmentKey,
  addedLoad?: Load,
  /** Only on an assisted exercise that helps with another (assistedVersions). */
  startingPoint?: StartingPoint | null
}

/** A bodyweight, and the day it's from: none when it's the profile's own. */
export type DatedBodyweight = SetWeight & { date: DateString | null }

export type ContextPriority = {
  muscleId: string,
  name: string,
  weeklySets: number,
  /** Null when it never was. */
  daysSinceLastWorked: number | null,
  needsPriority: boolean
}

/** What a plan is built from and checked against. It stays with the person: a model only gets planRequest's fields. */
export type PlanContext = {
  today: DateString,
  goal: Goal & {
    name: string | null,
    /** What they can lift once now. */
    estimatedMax: SetWeight | null,
    /** What the goal comes to as a one-rep max. */
    targetMax: SetWeight
  },
  profile: GymProfile,
  bodyweight: DatedBodyweight | null,
  schedule: ScheduleWeek[],
  exercises: ContextExercise[],
  musclePriority: ContextPriority[]
}

import type { NewActivity } from '../activities/types.ts'
import type { DateString } from '../dates/types.ts'
import type { BodyWeight, Exercise, ExerciseId, ExerciseMuscle, Muscle, Workout } from '../records/types.ts'
import type { WeightUnit } from '../units/types.ts'
import { activeDays } from './activeDays.ts'
import { bodyWeightPoints } from './bodyWeightPoints.ts'
import { liftProgress } from './liftProgress.ts'
import { muscleWeeks } from './muscleWeeks.ts'
import type { LoadKind, ProgressData, ProgressPoint } from './types.ts'

/** A lift done on fewer days than this has nothing to show in a chart yet. */
export const FEWEST_DAYS = 3
/** Half a year of sets for each muscle: more than the page shows, in case the file is some weeks old. */
const MUSCLE_WEEKS = 26

type Rows = {
  exercises: Exercise[],
  workouts: Workout[],
  bodyWeights: BodyWeight[],
  activities: NewActivity[],
  muscles: Muscle[],
  exerciseMuscle: ExerciseMuscle[],
  /** The lifts whose logged weight isn't the whole load */
  loadKinds?: Map<ExerciseId, LoadKind>,
  /** The days a lift was first done on another machine */
  machineChanges?: Map<ExerciseId, DateString[]>,
  unit?: WeightUnit
}

const rounded = (points: ProgressPoint[]): ProgressPoint[] =>
  points.map(({ date, amount }) => ({ date, amount: Math.round(amount * 100) / 100 }))

/**
 * What the progress charts show: the weigh-ins, each lift's best estimated max a day, the days with training, and each muscle's sets a week. The trends and the phases
 * aren't included: the page works them out.
 * @param rows
 * @returns the lifts in name order, without those done on fewer than FEWEST_DAYS days
 */
export const progressData = ({ exercises, workouts, bodyWeights, activities, muscles, exerciseMuscle, loadKinds = new Map(), machineChanges = new Map(), unit = 'kg' }: Rows): ProgressData => {
  const weighIns = bodyWeightPoints(bodyWeights, unit)
  const lifts = exercises
    .map(({ _id, name }) => ({
      _id,
      name,
      points: rounded(liftProgress(
        workouts.filter(workout => workout.exercise_id === _id),
        { unit, kind: loadKinds.get(_id) ?? 'weight', bodyWeights: weighIns }
      )),
      ...(machineChanges.has(_id) ? { newMachine: machineChanges.get(_id) ?? [] } : {})
    }))
    .filter(({ points }) => points.length >= FEWEST_DAYS)
    .toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
  return { unit, bodyWeight: rounded(weighIns), lifts, activeDays: activeDays(workouts, activities), muscles: muscleWeeks(muscles, exerciseMuscle, workouts, MUSCLE_WEEKS) }
}

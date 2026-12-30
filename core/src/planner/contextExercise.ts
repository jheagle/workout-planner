import { addDays } from '../dates/addDays.ts'
import type { DateString } from '../dates/types.ts'
import { isAssisted } from '../gym/isAssisted.ts'
import { loadFor } from '../gym/loadFor.ts'
import type { EquipmentKey, GymProfile, Machine } from '../gym/types.ts'
import type { BodyWeight, Exercise, Workout } from '../records/types.ts'
import { workoutWeight } from '../units/workoutWeight.ts'
import { assistedStart } from './assistedStart.ts'
import { bestEstimatedMax } from './bestEstimatedMax.ts'
import { bodyweightOn } from './bodyweightOn.ts'
import type { ContextExercise, ContextMuscle, LastSession } from './types.ts'

/** The estimated max comes from the last 90 days of a lift. */
export const HISTORY_DAYS = 90

type Options = {
  exercise: Exercise,
  equipment: EquipmentKey[],
  muscles: ContextMuscle[],
  /** This exercise's, none after today. */
  workouts: Array<Workout & { date: DateString }>,
  profile: GymProfile,
  bodyWeights: BodyWeight[],
  today: DateString
}

const lastSession = (workouts: Options['workouts']): LastSession | null => {
  const last = workouts.reduce<Options['workouts'][number] | null>((latest, workout) => latest && latest.date >= workout.date ? latest : workout, null)
  return last && { date: last.date, sets: last.sets ?? null, reps: last.reps ?? null, weight: workoutWeight(last) }
}

/** Weight added to a bodyweight exercise: what takes it, and the weights it makes. */
const addedFields = ({ equipment, ...load }: Machine) => ({ addedEquipment: equipment, addedLoad: load })

/** One exercise as a plan needs it: what it can be loaded to, its muscles, its last session and its estimated max. */
export const contextExercise = ({ exercise, equipment, muscles, workouts, profile, bodyWeights, today }: Options): ContextExercise => {
  const id = exercise._id
  const loaded = loadFor(profile, id, equipment)
  const assisted = isAssisted(loaded?.load)
  const added = loaded ? undefined : profile.addedWeight?.[id]
  const helpsWith = profile.assistedVersions?.[id]
  const historyStart = addDays(today, -HISTORY_DAYS)
  return {
    id,
    name: exercise.name,
    ...(exercise.custom ? { custom: true } : {}),
    equipment,
    loadedEquipment: loaded?.equipmentId ?? null,
    load: loaded?.load ?? null,
    muscles,
    last: lastSession(workouts),
    // A one-rep max from a counterweight means nothing: more weight is easier there
    estimatedMax: assisted
      ? null
      : bestEstimatedMax({
        workouts: workouts.filter(({ date }) => date >= historyStart),
        profile,
        bodyWeights,
        // Only the ones the profile names: an ab wheel doesn't lift the whole body
        liftsBody: !loaded && Boolean(added ?? profile.repMaxes?.[id])
      }),
    ...(added ? addedFields(added) : {}),
    ...(loaded && assisted && helpsWith
      ? { startingPoint: assistedStart(bodyweightOn(bodyWeights, profile, today), profile.repMaxes?.[helpsWith], loaded.load) }
      : {})
  }
}

import type { DateString } from '../dates/types.ts'
import type { ExerciseId, Workout } from '../records/types.ts'
import { workoutWeight } from '../units/workoutWeight.ts'
import type { LastSession, LoggedLine } from './types.ts'

type DatedWorkout = Workout & { date: DateString }

const loggedLine = (workout: Workout): LoggedLine => ({
  ...(workout.sets === undefined ? {} : { sets: workout.sets }),
  ...(workout.reps === undefined ? {} : { reps: workout.reps }),
  ...(workout.seconds === undefined ? {} : { seconds: workout.seconds }),
  ...(workout.rir === undefined ? {} : { rir: workout.rir }),
  weight: workoutWeight(workout)
})

/**
 * Each exercise's last session: all its lines from the last day it was done, not only one of them, since a session
 * often has several (a warm-up, then heavier sets). Workouts with no date are left out.
 * @param workouts - every logged workout, in any order
 * @returns the last session by exercise id
 */
export const lastSessions = (workouts: Workout[]): Map<ExerciseId, LastSession> => {
  const latest = new Map<ExerciseId, DatedWorkout[]>()
  for (const workout of workouts) {
    const { date } = workout
    if (!date) continue
    const known = latest.get(workout.exercise_id)
    const knownDate = known?.[0]?.date
    if (known && knownDate === date) known.push({ ...workout, date })
    else if (!knownDate || date > knownDate) latest.set(workout.exercise_id, [{ ...workout, date }])
  }
  const sessions = new Map<ExerciseId, LastSession>()
  for (const [exerciseId, rows] of latest) {
    const [first] = rows
    if (!first) continue
    const ordered = rows.toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0))
    sessions.set(exerciseId, { date: first.date, lines: ordered.map(loggedLine) })
  }
  return sessions
}

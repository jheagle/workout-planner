import type { doQuery } from './createReads.ts'
import type { ExerciseMuscle, Muscle, MuscleByExercise, MusclePriorityStat, Workout, WorkoutWithMuscles } from '../records/types.ts'
import { musclePriority } from '../rules/musclePriority.ts'
import { readRows } from './readRows.ts'

/**
 * Rank every muscle by how much it needs attention right now, from a real read of the database.
 * @param today - injectable for testing; defaults to the real current time
 */
export const makeGetMusclePriority = (query: doQuery) => async (today = new Date()): Promise<MusclePriorityStat[]> => {
    // Three whole reads, joined here: a join's `merge` of exercise_muscle picks the first link for each muscle across
    // every exercise, not this exercise's, so the ranks came out wrong. With packed records it's three requests
    const [muscles, workouts, links] = await Promise.all([
        readRows<Muscle>(query, 'read muscles'),
        readRows<Workout>(query, 'read workouts'),
        readRows<ExerciseMuscle>(query, 'read exercise_muscle')
    ])

    const musclesByExercise: Map<string, MuscleByExercise[]> = new Map()
    links.forEach(link => {
        const key = link.exercise_id
        const linked = musclesByExercise.get(key) ?? []
        linked.push({ _id: link.muscle_id, rank: link.muscle_rank })
        musclesByExercise.set(key, linked)
    })
    const workoutsWithMuscles: WorkoutWithMuscles[] = workouts.map(workout => ({ ...workout, muscles: musclesByExercise.get(workout.exercise_id) ?? [] }))
    return musclePriority(muscles, workoutsWithMuscles, today)
}
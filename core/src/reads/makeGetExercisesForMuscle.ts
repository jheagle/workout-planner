import type { Exercise, ExerciseMuscle } from "../records/types.ts"
import type { doQuery } from "./createReads.ts"
import { makeQuoteId, type applyQuote } from "./makeQuoteId.ts"

/** An exercise_muscle row joined to its exercise. */
type LinkWithExercise = ExerciseMuscle & { exercises: Exercise[] }

/**
 * Every exercise linked to a given muscle, via exercise_muscle, the biggest share of the work first.
 * @param muscleId
 */
export const makeGetExercisesForMuscle = ({ query, quote }: { query: doQuery, quote: applyQuote }) => async (muscleId: string): Promise<Exercise[]> => {
    const quoteId = makeQuoteId(quote)
    const queryString = 'read exercise_muscle.exercises' +
        ' on exercise_muscle.exercise_id = exercises._id' +
        ` where muscle_id = ${String(quoteId(muscleId))}`
    const [rows] = await query(queryString) as [LinkWithExercise[]]
    // The exercises that work this muscle most come first
    return rows
        .flatMap(row => row.exercises[0] ? [{ rank: row.muscle_rank, exercise: row.exercises[0] }] : [])
        .sort((first, second) => second.rank - first.rank || first.exercise.name.localeCompare(second.exercise.name))
        .map(({ exercise }) => exercise)
}

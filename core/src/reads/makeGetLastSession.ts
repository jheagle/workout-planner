import type { Workout } from "../records/types.ts"
import type { doQuery } from "./createReads.ts"
import { makeQuoteId, type applyQuote } from "./makeQuoteId.ts"
import { readRows } from "./readRows.ts"

/**
 * The most recently logged workout for a given exercise, or null if it's never been logged.
 * @param exerciseId
 */
export const makeGetLastSession = ({ query, quote }: { query: doQuery, quote: applyQuote }) => async (exerciseId: string): Promise<Workout | null> => {
    const quoteId = makeQuoteId(quote)
    const queryString = `read workouts where exercise_id = ${String(quoteId(exerciseId))} sort date desc limit 1`
    const [session] = await readRows<Workout>(query, queryString)
    return session ?? null
}
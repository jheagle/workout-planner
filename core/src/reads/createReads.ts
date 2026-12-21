import { makeGetExercisesForMuscle } from './makeGetExercisesForMuscle.ts'
import { makeGetLastSession } from './makeGetLastSession.ts'
import { makeGetMusclePriority } from './makeGetMusclePriority.ts'
import { makeGetPlannedDays } from './makeGetPlannedDays.ts'
import type { query } from 'json-fs-query'
import type { applyQuote } from './makeQuoteId.ts'

/** json-fs-query's query: Node's build or the browser's, both run the same queries. */
export type doQuery = typeof query

/**
 * The app's reads, given the json-fs-query `query` and `quote` to run them with: Node's (workoutQueries.js, for the
 * API server and the tests) or the browser build's (browserReads.js, for the page, which reads database/ from its own
 * origin over fetch()). Reads need no server; only writes do.
 * @param {{query: Function, quote: Function}} jsonFsQuery
 * @returns {{quoteId: Function, getMusclePriority: Function, getExercisesForMuscle: Function, getLastSession: Function}}
 */
export const createReads = ({ query, quote }: { query: doQuery, quote: applyQuote }) => {
  const quoteId = (value: string) => quote(value)
  const getMusclePriority = makeGetMusclePriority(query)
  const getExercisesForMuscle = makeGetExercisesForMuscle({ query, quote })
  const getLastSession = makeGetLastSession({ query, quote })
  const getPlannedDays = makeGetPlannedDays({ query, quote })

  return { quoteId, getMusclePriority, getExercisesForMuscle, getLastSession, getPlannedDays }
}

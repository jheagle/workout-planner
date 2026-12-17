import * as jsonFsQueryModule from 'json-fs-query'
import { createReads } from '../../../core/src/reads/createReads'

type JsonFsQuery = typeof jsonFsQueryModule

declare global {
  interface Window {
    /** json-fs-query's browser build, when a page loads it as a plain script (muscles.html does). */
    jsonFsQuery?: JsonFsQuery
  }
}

// The browser build when the page loaded it, else the package itself
const jsonFsQuery: JsonFsQuery = window.jsonFsQuery ?? jsonFsQueryModule

// The page reads database/ from its own origin: no server needed to read. A local server writes those files while the
// page is open, so every file is checked with the server first instead of being read from the browser's cache
// (fetchOptions, json-fs-query 3.4.0): an unchanged file is a short 304.
jsonFsQuery.configure({ databasePath: 'database/', fetchOptions: { cache: 'no-cache' } })

export const { getMusclePriority, getExercisesForMuscle, getLastSession, getPlannedDays } = createReads(jsonFsQuery)

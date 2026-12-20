import type { LoggingExercise } from '../../../../core/src/logging/types'
import type { Fetch } from '../fetchPlannedDays'
import { isLoggingExercise } from './isLoggingExercise'

/**
 * Every exercise with its last session, from data/logging.json. The file is kept on the device with the app, so once
 * the app opens offline, this works there too.
 * @param fetchFn - fetch, or a stand-in in tests.
 * @returns The exercises in name order.
 * @throws When the file can't be loaded or isn't a list of exercises. On the dev server that usually means it wasn't
 *   written yet: run `npm run data:logging` in the repo root.
 */
export const fetchLoggingExercises = async (fetchFn: Fetch = fetch): Promise<LoggingExercise[]> => {
  // BASE_URL: the published app is in a folder of its site, not at the top
  const response = await fetchFn(`${import.meta.env.BASE_URL}data/logging.json`)
  if (!response.ok) {
    throw new Error(`Couldn't load the exercises: ${response.statusText || `status ${String(response.status)}`}`)
  }
  const body: unknown = await response.json().catch(() => undefined)
  if (!Array.isArray(body) || !body.every(isLoggingExercise)) {
    throw new Error("Couldn't load the exercises: data/logging.json is missing or isn't a list of exercises")
  }
  return body
}

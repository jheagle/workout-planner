import type { ProgressData } from '../../../../core/src/progress/types'
import type { Fetch } from '../fetchPlannedDays'
import { isProgressData } from './isProgressData'

/**
 * The progress charts' data, from data/progress.json. The file is kept on the device with the app, so it works offline.
 * @param fetchFn - fetch, or a stand-in in tests.
 * @throws When the file can't be loaded or isn't progress data. On the dev server that usually means it wasn't written
 *   yet: run `npm run data:progress` in the repo root.
 */
export const fetchProgress = async (fetchFn: Fetch = fetch): Promise<ProgressData> => {
  const response = await fetchFn(`${import.meta.env.BASE_URL}data/progress.json`)
  if (!response.ok) {
    throw new Error(`Couldn't load the progress: ${response.statusText || `status ${String(response.status)}`}`)
  }
  const body: unknown = await response.json().catch(() => undefined)
  if (!isProgressData(body)) {
    throw new Error("Couldn't load the progress: data/progress.json is missing or isn't progress data")
  }
  return body
}

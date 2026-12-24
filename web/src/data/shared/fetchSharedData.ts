import { isSharedData } from './isSharedData'
import type { SharedData } from './types'

/** fetch, or a stand-in for it in tests. */
export type Fetch = typeof fetch

/**
 * The exercises and muscles, from data/shared.json. The file is kept on the device with the app, so this works offline.
 * @param fetchFn - fetch, or a stand-in in tests.
 * @throws When the file can't be loaded or isn't the shared data. On the dev server that usually means it wasn't
 *   written yet: run `npm run data:logging` in the repo root.
 */
export const fetchSharedData = async (fetchFn: Fetch = fetch): Promise<SharedData> => {
  // BASE_URL: the published app can be in a folder of its site, not at the top
  const response = await fetchFn(`${import.meta.env.BASE_URL}data/shared.json`)
  if (!response.ok) {
    throw new Error(`Couldn't load the exercises: ${response.statusText || `status ${String(response.status)}`}`)
  }
  const body: unknown = await response.json().catch(() => undefined)
  if (!isSharedData(body)) throw new Error("Couldn't load the exercises: data/shared.json is missing or damaged")
  return body
}

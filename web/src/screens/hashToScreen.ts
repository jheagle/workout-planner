import type { Screen } from './screens'
import { HOME_SCREEN, SCREEN_NAMES } from './screens'

/**
 * The screen an address is for.
 * @param hash - The end of the address, such as #plan.
 * @returns That screen, or the home screen when there's no such one.
 */
export const hashToScreen = (hash: string): Screen => {
  const name = hash.slice(1)
  return Object.hasOwn(SCREEN_NAMES, name) ? name as Screen : HOME_SCREEN
}

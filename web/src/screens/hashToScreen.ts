import type { Screen } from './screens'
import { HOME_SCREEN, SCREENS } from './screens'

/**
 * The screen an address is for.
 * @param hash - The end of the address, such as #plan.
 * @returns That screen, or the home screen when there's no such one.
 */
export const hashToScreen = (hash: string): Screen => {
  const name = hash.slice(1)
  return (SCREENS as readonly string[]).includes(name) ? name as Screen : HOME_SCREEN
}

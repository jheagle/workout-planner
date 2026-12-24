import { useSyncExternalStore } from 'react'
import { hashToScreen } from './hashToScreen'
import type { Screen } from './screens'

const watchAddress = (onChange: () => void): (() => void) => {
  window.addEventListener('hashchange', onChange)
  return () => { window.removeEventListener('hashchange', onChange) }
}

/** The screen in the address, so links, the back button and a reload all work. */
export const useScreen = (): Screen => useSyncExternalStore(watchAddress, () => hashToScreen(window.location.hash))

import { useSyncExternalStore } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { DateString } from '../../../core/src/dates/types'

const watchReturns = (onChange: () => void): (() => void) => {
  document.addEventListener('visibilitychange', onChange)
  window.addEventListener('focus', onChange)
  return () => {
    document.removeEventListener('visibilitychange', onChange)
    window.removeEventListener('focus', onChange)
  }
}

/** Today's date, looked at again each time the person comes back to the page: a phone keeps a page open for days. */
export const useToday = (): DateString => useSyncExternalStore(watchReturns, () => localDate())

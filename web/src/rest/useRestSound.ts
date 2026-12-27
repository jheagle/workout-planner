import { useEffect } from 'react'
import { readRestSound } from '../data/rest/restChoices'
import { playRestSound, prepareRestSound, TOO_LATE } from './restSound'

/**
 * Makes a sound at the end of a rest, when that's turned on.
 * @param end - When the rest ends, if there's one.
 */
export const useRestSound = (end: number | undefined): void => {
  useEffect(() => {
    const prepare = (): void => { if (readRestSound()) prepareRestSound() }
    document.addEventListener('click', prepare)
    return () => { document.removeEventListener('click', prepare) }
  }, [])

  useEffect(() => {
    // Over already: the app was opened again later
    if (end === undefined || end <= Date.now()) return
    const timer = window.setTimeout(() => {
      if (readRestSound() && Date.now() - end < TOO_LATE) void playRestSound()
    }, end - Date.now())
    return () => { window.clearTimeout(timer) }
  }, [end])
}

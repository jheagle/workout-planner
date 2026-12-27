import { useState } from 'react'
import { readRestEnd, saveRestEnd } from '../data/rest/restEnd'
import { readRestLength } from '../data/rest/restLength'
import { useRestSound } from './useRestSound'
import { useScreenOn } from './useScreenOn'

export type Rest = {
  /** When it ends, or ended; undefined when there's none. */
  end: number | undefined,
  /** The exercise after it, when a planned day is being done. */
  next: string | undefined,
  /** Start resting, unless the timer is turned off. */
  start: () => void,
  /** Rest longer, from now when it's over already. */
  add: (seconds: number) => void,
  stop: () => void,
  setNext: (name: string | undefined) => void
}

/** The rest between sets. It keeps the time it ends, so it's right again after the phone was locked or the app closed. */
export const useRest = (): Rest => {
  const [end, setEnd] = useState(readRestEnd)
  const [next, setNext] = useState<string>()
  useRestSound(end)
  useScreenOn(end)
  const change = (changed: number | undefined): void => {
    saveRestEnd(changed)
    setEnd(changed)
  }
  return {
    end,
    next,
    start: () => {
      const length = readRestLength()
      change(length ? Date.now() + length * 1000 : undefined)
    },
    add: seconds => { change(Math.max(end ?? 0, Date.now()) + seconds * 1000) },
    stop: () => { change(undefined) },
    setNext
  }
}

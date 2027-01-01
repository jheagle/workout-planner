import { useState } from 'react'
import type { TextKey } from '../text/catalog'
import { serverFailure } from '../text/serverFailure'
import { t } from '../text/t'

type Asking = {
  /** Do something, once at a time, and say what went wrong if it did. */
  ask: (question: () => Promise<void>) => Promise<void>,
  isBusy: boolean,
  /** What went wrong the last time, to show; empty when nothing did. */
  problem: string,
  setProblem: (problem: string) => void
}

/**
 * Asking the server something from a form.
 * @param problemOf - Which text to show for an error. One on our server has its own text.
 */
export const useAsk = (problemOf: (error: unknown) => TextKey): Asking => {
  const [problem, setProblem] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const ask = async (question: () => Promise<void>): Promise<void> => {
    if (isBusy) return
    setIsBusy(true)
    setProblem('')
    try {
      await question()
    } catch (error) {
      setProblem(serverFailure(error) ?? t(problemOf(error)))
    } finally {
      setIsBusy(false)
    }
  }
  return { ask, isBusy, problem, setProblem }
}

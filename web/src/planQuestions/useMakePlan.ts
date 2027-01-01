import { useEffect, useRef, useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import type { MadePlan } from '../../../core/src/madePlan/types'
import type { GoalAdvice } from '../../../core/src/planner/goalAdvice'
import { makePlan } from '../data/plan/makePlan'
import { planProblem } from './planProblem'

type Making = {
  isMaking: boolean,
  /** The goal is out of reach: what fits better. */
  advice: GoalAdvice | undefined,
  problem: string,
  /** @param isOwnDecision - They go on with a goal that's out of reach. */
  make: (startDate: DateString | undefined, isOwnDecision: boolean) => Promise<void>,
  stop: () => void,
  /** The answers change, so what was said about them is over. */
  forget: () => void
}

/** Have a plan made, and stop it. Leaving the page stops it too. */
export const useMakePlan = (onMade: (madePlan: MadePlan) => void): Making => {
  const asking = useRef<AbortController>(undefined)
  const [isMaking, setIsMaking] = useState(false)
  const [advice, setAdvice] = useState<GoalAdvice>()
  const [problem, setProblem] = useState('')

  useEffect(() => () => { asking.current?.abort() }, [])

  const forget = (): void => {
    setAdvice(undefined)
    setProblem('')
  }

  const make = async (startDate: DateString | undefined, isOwnDecision: boolean): Promise<void> => {
    asking.current?.abort()
    const controller = new AbortController()
    asking.current = controller
    const { signal } = controller
    forget()
    setIsMaking(true)
    try {
      const result = await makePlan({ today: new Date(), startDate, isOwnDecision, signal })
      if (signal.aborted) return
      if ('advice' in result) setAdvice(result.advice)
      else onMade(result.madePlan)
    } catch (error) {
      if (signal.aborted) return
      setProblem(planProblem(error))
    }
    setIsMaking(false)
  }

  const stop = (): void => {
    asking.current?.abort()
    setIsMaking(false)
  }

  return { isMaking, advice, problem, make, stop, forget }
}

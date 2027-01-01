import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import type { MadePlan } from '../../../core/src/madePlan/types'
import type { GoalAdvice } from '../../../core/src/planner/goalAdvice'
import { goOnWithPlan } from '../data/plan/goOnWithPlan'
import { makePlan } from '../data/plan/makePlan'
import { Paused } from '../data/plan/Paused'
import { readWaitingPlan } from '../data/plan/waitingPlan'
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

/**
 * Have a plan made, and stop it. When they leave, the server goes on, and here it goes on too once they're back.
 * @param isReady - The page can show a plan.
 * @param onMade
 */
export const useMakePlan = (isReady: boolean, onMade: (madePlan: MadePlan) => void): Making => {
  const asking = useRef<AbortController>(undefined)
  const [isMaking, setIsMaking] = useState(() => readWaitingPlan() !== undefined)
  const [advice, setAdvice] = useState<GoalAdvice>()
  const [problem, setProblem] = useState('')

  const forget = (): void => {
    setAdvice(undefined)
    setProblem('')
  }

  const run = async (work: (signal: AbortSignal) => Promise<{ madePlan: MadePlan | null } | { advice: GoalAdvice }>): Promise<void> => {
    asking.current?.abort(new Paused())
    const controller = new AbortController()
    asking.current = controller
    const { signal } = controller
    try {
      const result = await work(signal)
      if (signal.aborted) return
      if ('advice' in result) setAdvice(result.advice)
      else if (result.madePlan) onMade(result.madePlan)
    } catch (error) {
      if (signal.aborted) return
      setProblem(planProblem(error))
    }
    setIsMaking(false)
  }

  const make = async (startDate: DateString | undefined, isOwnDecision: boolean): Promise<void> => {
    forget()
    setIsMaking(true)
    await run(signal => makePlan({ today: new Date(), startDate, isOwnDecision, signal }))
  }

  const goOn = useEffectEvent(() => { void run(async signal => ({ madePlan: await goOnWithPlan(signal) })) })
  useEffect(() => {
    if (!isReady) return undefined
    let isHere = true
    if (readWaitingPlan()) void Promise.resolve().then(() => { if (isHere) goOn() })
    return () => {
      isHere = false
      asking.current?.abort(new Paused())
    }
  }, [isReady])

  const stop = (): void => {
    asking.current?.abort()
    setIsMaking(false)
  }

  return { isMaking, advice, problem, make, stop, forget }
}

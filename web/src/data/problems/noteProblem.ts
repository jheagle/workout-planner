import { hashToScreen } from '../../screens/hashToScreen'
import { codePlaces } from './codePlaces'
import { PROBLEMS_KEY, readProblems } from './readProblems'
import type { Problem } from './types'

const MOST = 10

const kindOf = (error: unknown): string => {
  if (!(error instanceof Error)) return typeof error
  return /^\w{1,40}$/.test(error.name) ? error.name : 'Error'
}

/**
 * Keep a short note on this device of something that broke, for a report the user may choose to send. It never throws.
 * @param error - What was thrown. Its message isn't kept.
 */
export const noteProblem = (error: unknown): void => {
  const problem: Problem = {
    at: new Date().toISOString(),
    times: 1,
    kind: kindOf(error),
    // Only a known screen's name: the address can hold a sign-in link's code
    screen: hashToScreen(window.location.hash),
    places: error instanceof Error ? codePlaces(error.stack) : []
  }
  const [last, ...older] = readProblems()
  const isSame = last?.kind === problem.kind && last.screen === problem.screen && last.places.join() === problem.places.join()
  const problems = !last ? [problem] : isSame ? [{ ...problem, times: last.times + 1 }, ...older] : [problem, last, ...older]
  try {
    window.localStorage.setItem(PROBLEMS_KEY, JSON.stringify(problems.slice(0, MOST)))
  } catch {
    // Storage is turned off or full
  }
}

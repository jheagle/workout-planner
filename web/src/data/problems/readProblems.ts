import { isRecord } from '../isRecord'
import type { Problem } from './types'

/** Also deleted with the app's other names (../store/deleteAllData). */
export const PROBLEMS_KEY = 'workoutPlanner.problems'

const isProblem = (value: unknown): value is Problem => isRecord(value) &&
  typeof value.at === 'string' && typeof value.times === 'number' && typeof value.kind === 'string' &&
  typeof value.screen === 'string' && Array.isArray(value.places) && value.places.every(place => typeof place === 'string')

/** The last things that broke on this device, the newest first. */
export const readProblems = (): Problem[] => {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(PROBLEMS_KEY) ?? '[]')
    return Array.isArray(stored) ? stored.filter(isProblem) : []
  } catch {
    return []
  }
}

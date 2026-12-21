import type { PlannedDay } from '../../../core/src/records/types'
<<<<<<< HEAD
=======
import { isRecord } from './isRecord'
>>>>>>> main

/** fetch, or a stand-in for it in tests. */
export type Fetch = typeof fetch

/** The error the API answers with: `{ error: message }` and a 4xx status. */
type ApiError = { error?: unknown }

<<<<<<< HEAD
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

=======
>>>>>>> main
/**
 * Whether a value from the API has a planned day's shape. Checked once here, at the boundary, so the page can trust
 * the type after.
 * @param value - One item of the API's answer.
 */
export const isPlannedDay = (value: unknown): value is PlannedDay =>
  isRecord(value) &&
  typeof value.date === 'string' &&
  typeof value.week === 'number' &&
  typeof value.kind === 'string' &&
  (value.exercises === undefined || (Array.isArray(value.exercises) && value.exercises.every(exercise =>
    isRecord(exercise) && typeof exercise.name === 'string' && typeof exercise.sets === 'number' && typeof exercise.reps === 'number'
  )))

/**
 * The active plan's days from a date on, from GET /api/planned-days.
 * @param from - The first day, as YYYY-MM-DD.
 * @param days - How many days to read (the API takes 1 to 28).
 * @param fetchFn - fetch, or a stand-in in tests.
 * @returns The planned days, in date order; none when there's no active plan.
 * @throws When the API can't be reached, answers with an error, or answers with something that isn't planned days.
 */
export const fetchPlannedDays = async (from: string, days = 2, fetchFn: Fetch = fetch): Promise<PlannedDay[]> => {
  const params = new URLSearchParams({ from, days: String(days) })
  const response = await fetchFn(`/api/planned-days?${params.toString()}`)
  const body: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const message = isRecord(body) && typeof (body as ApiError).error === 'string' ? (body as ApiError).error as string : response.statusText
    throw new Error(`Couldn't read the planned days: ${message || `status ${String(response.status)}`}`)
  }
  if (!Array.isArray(body) || !body.every(isPlannedDay)) {
    throw new Error("Couldn't read the planned days: the answer isn't a list of planned days")
  }
  return body
}

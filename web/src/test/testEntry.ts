import type { LoggedEntry } from '../../../core/src/logging/types'

/**
 * An entry for tests.
 * @param values - What differs from 3 x 10 at 50 lbs on 2026-12-19.
 */
export const testEntry = (values: Partial<LoggedEntry> = {}): LoggedEntry => ({
  exercise_id: '11111111-1111-4111-8111-111111111111',
  date: '2026-12-19',
  type: 'strength',
  sets: 3,
  reps: 10,
  weight: { amount: 50, unit: 'lbs' },
  ...values
})

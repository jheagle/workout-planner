import { Pool } from 'pg'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { clearOldSignIns } from '../signIn/clearOldSignIns.ts'
import { clearEveryHour } from './clearEveryHour.ts'

vi.mock('../signIn/clearOldSignIns.ts', () => ({ clearOldSignIns: vi.fn(() => Promise.resolve()) }))

const HOUR = 60 * 60_000
/** Never used, so it never connects. */
const pool = new Pool()

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

test('it runs at the start and each hour, until it is stopped', async () => {
  const stop = clearEveryHour(pool)
  expect(clearOldSignIns).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(2 * HOUR)
  expect(clearOldSignIns).toHaveBeenCalledTimes(3)
  stop()
  await vi.advanceTimersByTimeAsync(2 * HOUR)
  expect(clearOldSignIns).toHaveBeenCalledTimes(3)
})

test('when it fails, only the code is logged and the next hour tries again', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.mocked(clearOldSignIns).mockRejectedValueOnce(Object.assign(new Error('ann@example.com'), { code: '57P01' }))
  const stop = clearEveryHour(pool)
  await vi.advanceTimersByTimeAsync(HOUR)
  expect(log.mock.calls).toEqual([["Couldn't remove old sign-ins: 57P01"]])
  expect(clearOldSignIns).toHaveBeenCalledTimes(2)
  stop()
})

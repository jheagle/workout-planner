import { afterEach, expect, test, vi } from 'vitest'
import { nextCelebration } from './nextCelebration'

afterEach(() => {
  vi.unstubAllGlobals()
  window.localStorage.clear()
})

test('counts up, and starts again from a value it cannot read', () => {
  expect([nextCelebration(), nextCelebration(), nextCelebration()]).toEqual([0, 1, 2])
  window.localStorage.setItem('workoutPlanner.celebrations', 'many')
  expect(nextCelebration()).toBe(0)
})

test('works without storage', () => {
  vi.stubGlobal('localStorage', undefined)
  expect(nextCelebration()).toBeGreaterThanOrEqual(0)
})

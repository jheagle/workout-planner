import { expect, test } from 'vitest'
import { hashToScreen } from './hashToScreen'

test.each([['#plan', 'plan'], ['#settings', 'settings'], ['#privacy', 'privacy'], ['', 'today'], ['#nothing', 'today'], ['#toString', 'today']])('%j is %s', (hash, screen) => {
  expect(hashToScreen(hash)).toBe(screen)
})

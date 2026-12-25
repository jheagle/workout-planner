import { expect, test } from 'vitest'
import { formatFocus } from './formatFocus'

test('reads as the start of a line', () => {
  expect(formatFocus(['legs', 'glutes'])).toBe('Legs and glutes')
  expect(formatFocus(['core'])).toBe('Core')
  expect(formatFocus('full')).toBe('Full body')
})

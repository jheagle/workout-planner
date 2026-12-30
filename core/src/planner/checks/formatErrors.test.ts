import { expect, test } from 'vitest'
import { formatErrors } from './formatErrors.ts'

test('one line each, the field first', () => {
  expect(formatErrors([{ path: 'weeks[0]', message: 'too much' }, { path: '', message: 'empty' }])).toBe('- weeks[0]: too much\n- plan: empty')
})

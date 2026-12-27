import { describe, expect, test } from 'vitest'
import { readEmail } from './readEmail.ts'

describe('readEmail', () => {
  test.each([
    ['ann@example.com', 'ann@example.com'], [' Ann.B+gym@Mail.Example.CO.uk ', 'ann.b+gym@mail.example.co.uk'], ["o'neil@a-b.ca", "o'neil@a-b.ca"]
  ])('%s is one', (email, read) => { expect(readEmail({ email })).toBe(read) })

  test.each([
    undefined, 5, '', 'ann', 'ann@', '@example.com', 'ann@example', 'a b@example.com', 'ann@example.com, bo@example.com', '<ann@example.com>',
    'ann@example.com\nBcc: bo@example.com', 'ann@-example.com', 'ann@example..com', 'ann@@example.com',
    // The Kelvin sign: a "k" in lowercase
    '\u212Aim@example.com', `ann@${'a.'.repeat(130)}com`
  ])('%j is not', email => { expect(() => readEmail({ email })).toThrow('email address') })

  test('nor is a body without one', () => { expect(() => readEmail(null)).toThrow('email address') })
})

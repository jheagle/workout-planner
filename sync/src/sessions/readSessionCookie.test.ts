import { expect, test } from 'vitest'
import { readSessionCookie } from './readSessionCookie.ts'
import { sessionCookie } from './sessionCookie.ts'

const token = `${'aZ0_-'.repeat(8)}abc`

test('the cookie the server sets is read back, alone or between others', () => {
  const pair = sessionCookie(token).split(';')[0] ?? ''
  expect([pair, `a=1; ${pair}; b=2`, `a=1;${pair}`].map(readSessionCookie)).toEqual([token, token, token])
})

test('scripts, plain HTTP and other sites get no part of it', () => {
  expect(sessionCookie(token)).toBe(`__Host-session=${token}; Path=/; Max-Age=15552000; Secure; HttpOnly; SameSite=Strict`)
  // On a shared computer it goes when the browser closes
  expect(sessionCookie(token, true)).toBe(`__Host-session=${token}; Path=/; Secure; HttpOnly; SameSite=Strict`)
})

test.each([
  undefined, '', '__Host-session=', `session=${token}`, `x__Host-session=${token}`, `__Host-session=${token}x`, `__Host-session=${token.slice(1)}`,
  `__Host-session=${token.slice(1)}%`, `a=__Host-session=${token}`
])('%s has no session', header => {
  expect(readSessionCookie(header)).toBeNull()
})

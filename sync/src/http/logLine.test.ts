import { expect, test } from 'vitest'
import { logLine } from './logLine.ts'
import { makeReference } from './makeReference.ts'

const answered = { method: 'GET', url: '/entries', status: 200, took: 12.4, reference: '7F3-K2Q' }

test('a line has the path, the status, the time and the reference, and why it failed', () => {
  expect(logLine(answered)).toBe('GET /entries 200 12ms 7F3-K2Q')
  expect(logLine({ ...answered, status: 500, failure: '08006' })).toBe('GET /entries 500 12ms 7F3-K2Q 08006')
})

test('nothing of what was asked is in it: not after the "?", nor a path that is not ours', () => {
  expect(logLine({ ...answered, url: '/passkeys?id=secret' })).toBe('GET /passkeys 200 12ms 7F3-K2Q')
  for (const url of ['/ann@example.com', '/entries/secret', '//entries', '/entries\nGET', undefined]) expect(logLine({ ...answered, url })).toBe('GET other 200 12ms 7F3-K2Q')
})

test('a reference is short and easy to read out, and each request has its own', () => {
  const references = Array.from({ length: 100 }, makeReference)
  for (const reference of references) expect(reference).toMatch(/^[B-Z2-9]{3}-[B-Z2-9]{3}$/)
  expect(new Set(references).size).toBe(100)
})

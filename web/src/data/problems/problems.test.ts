import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { codePlaces } from './codePlaces'
import { noteProblem } from './noteProblem'
import { PROBLEMS_KEY, readProblems } from './readProblems'
import { watchForProblems } from './watchForProblems'

beforeEach(() => {
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})
afterEach(() => { vi.restoreAllMocks() })

const errorAt = (line: number, message = 'broke'): Error => {
  const error = new TypeError(message)
  error.stack = `TypeError: ${message}\n    at save (https://workout.evanget.fit/assets/index-Bx3k.js:${String(line)}:345)`
  return error
}

test('reads the places from each browser\'s stack, and nothing else', () => {
  expect(codePlaces('TypeError: no bench 80 kg\n    at save (https://a.fit/assets/index-Bx3k.js:12:345)\n    at https://a.fit/assets/index-Bx3k.js:7:8'))
    .toEqual(['index-Bx3k.js:12:345', 'index-Bx3k.js:7:8'])
  expect(codePlaces('save@https://a.fit/assets/index-Bx3k.js:12:345\n@https://a.fit/assets/index-Bx3k.js:7:8'))
    .toEqual(['index-Bx3k.js:12:345', 'index-Bx3k.js:7:8'])
  expect(codePlaces()).toEqual([])
})

test('keeps the kind, the screen and the place, but not the message or the address', () => {
  window.history.replaceState(null, '', '/#settings')
  noteProblem(errorAt(12, 'Unexpected "Evan, 80 kg"'))
  expect(readProblems()).toEqual([{ at: expect.any(String) as string, times: 1, kind: 'TypeError', screen: 'settings', places: ['index-Bx3k.js:12:345'] }])
  window.history.replaceState(null, '', '/#sign-in=secret')
  noteProblem('Evan, 80 kg')
  expect(readProblems()[0]).toMatchObject({ kind: 'string', screen: 'today', places: [] })
  expect(window.localStorage.getItem(PROBLEMS_KEY)).not.toMatch(/Evan|80 kg|secret|https/)
})

test('counts the same one again, and keeps the last ten', () => {
  noteProblem(errorAt(1))
  noteProblem(errorAt(1))
  expect(readProblems()).toMatchObject([{ times: 2 }])
  for (let line = 2; line <= 12; line++) noteProblem(errorAt(line))
  expect(readProblems()).toHaveLength(10)
  expect(readProblems()[0]?.places).toEqual(['index-Bx3k.js:12:345'])
})

test('starts again when what was stored can\'t be read, and never throws', () => {
  window.localStorage.setItem(PROBLEMS_KEY, '{not json')
  expect(readProblems()).toEqual([])
  window.localStorage.setItem(PROBLEMS_KEY, '[{"kind":"Error"}]')
  expect(readProblems()).toEqual([])
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
  expect(() => { noteProblem(errorAt(1)) }).not.toThrow()
})

test('notes what nothing else handled', () => {
  watchForProblems()
  window.dispatchEvent(new ErrorEvent('error', { message: 'ResizeObserver loop' }))
  expect(readProblems()).toEqual([])
  window.dispatchEvent(new ErrorEvent('error', { error: errorAt(3) }))
  window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: errorAt(4) }))
  expect(readProblems().map(({ places }) => places[0])).toEqual(['index-Bx3k.js:4:345', 'index-Bx3k.js:3:345'])
})

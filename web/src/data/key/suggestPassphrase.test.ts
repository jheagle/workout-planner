import { afterEach, expect, test, vi } from 'vitest'
import { cleanPassphrase } from './cleanPassphrase'
import { SHORTEST } from './passphrase'
import { suggestPassphrase } from './suggestPassphrase'
import { WORDS } from './words'

afterEach(() => { vi.restoreAllMocks() })

/** Give these numbers instead of random ones. */
const numbers = (...list: number[]) => vi.spyOn(crypto, 'getRandomValues').mockImplementation(array => {
  (array as unknown as Uint16Array)[0] = list.shift() ?? 0
  return array
})

test('the words are easy to type, and all different', () => {
  expect(WORDS).toHaveLength(1278)
  expect(new Set(WORDS).size).toBe(WORDS.length)
  expect(WORDS.filter(word => !/^[a-z]{3,5}$/.test(word))).toEqual([])
})

test('six words that can be used as they are, and never the same twice', () => {
  const some = Array.from({ length: 200 }, suggestPassphrase)
  expect(new Set(some).size).toBe(200)
  for (const text of some) {
    expect(text.split(' ').every(word => WORDS.includes(word))).toBe(true)
    expect(text.split(' ')).toHaveLength(6)
    expect(cleanPassphrase(text)).toBe(text)
    expect(text.length).toBeGreaterThanOrEqual(SHORTEST)
  }
})

test('every word is as likely: the first and last can come up, and numbers past the last whole round are skipped', () => {
  // 51 rounds of 1278 words end at 65178
  numbers(0, 65_535, 65_178, 65_177, 1277, 1278, 1, 2)
  expect(suggestPassphrase().split(' ')).toEqual([0, 1277, 1277, 0, 1, 2].map(index => WORDS[index]))
})

/**
 * @jest-environment node
 */
import { fromBase64Url, fromCrockford, fromUtf8, toBase64Url, toBytes, toCrockford } from './encoding.js'

const bytesOf = (...values) => Uint8Array.from(values)

describe('base64url', () => {
  test('matches RFC 4648\'s test vectors, with no padding', () => {
    const vectors = [['', ''], ['f', 'Zg'], ['fo', 'Zm8'], ['foo', 'Zm9v'], ['foob', 'Zm9vYg'], ['fooba', 'Zm9vYmE'], ['foobar', 'Zm9vYmFy']]
    vectors.forEach(([text, encoded]) => {
      expect(toBase64Url(toBytes(text))).toBe(encoded)
      expect(fromUtf8(fromBase64Url(encoded))).toBe(text)
    })
  })

  test('uses - and _ where base64 has + and /, and reads padded text too', () => {
    expect(toBase64Url(bytesOf(0xfb, 0xff, 0xbf))).toBe('-_-_')
    expect(fromBase64Url('Zm8=')).toEqual(toBytes('fo'))
  })

  test('round-trips every byte value', () => {
    const all = Uint8Array.from({ length: 256 }, (_, index) => index)
    expect(fromBase64Url(toBase64Url(all))).toEqual(all)
  })

  test('refuses text that isn\'t base64url', () => {
    expect(() => fromBase64Url('Zm9v+')).toThrow('Not base64url text')
    expect(() => fromBase64Url('Zm9vY')).toThrow('Not base64url text')
  })
})

describe('Crockford base32', () => {
  test('known values, in groups of four', () => {
    expect(toCrockford(bytesOf(0, 0, 0, 0, 0))).toBe('0000-0000')
    expect(toCrockford(bytesOf(0xff, 0xff, 0xff, 0xff, 0xff))).toBe('ZZZZ-ZZZZ')
    // 'f' = 01100 110(00): C and R
    expect(toCrockford(toBytes('f'))).toBe('CR')
  })

  test('32 bytes make 52 characters in 13 groups, and read back', () => {
    const bytes = Uint8Array.from({ length: 32 }, (_, index) => index * 7)
    const text = toCrockford(bytes)
    expect(text.replace(/-/g, '')).toHaveLength(52)
    expect(text.split('-')).toHaveLength(13)
    expect(fromCrockford(text, 32)).toEqual(bytes)
  })

  test('forgives the way people copy codes: case, spaces, dashes, O for 0, I and L for 1', () => {
    const bytes = bytesOf(0x00, 0x42, 0x08, 0x61, 0x90)
    const text = toCrockford(bytes)
    expect(text).toBe('0110-GRCG')
    expect(fromCrockford('o1 iO gr cg', 5)).toEqual(bytes)
  })

  test('refuses a wrong length, a character outside the alphabet, and a last character that doesn\'t fit', () => {
    expect(() => fromCrockford('0000-000', 5)).toThrow('Expected 8 characters, got 7')
    expect(() => fromCrockford('0000-000U', 5)).toThrow('\'U\' is not a valid character')
    // 'CR' holds 'f'; 'CS' sets one of the two unused bits
    expect(() => fromCrockford('CS', 1)).toThrow('check for a typo')
  })
})

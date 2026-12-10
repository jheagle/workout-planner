/**
 * Byte encodings for the crypto core: base64url for keys and boxes stored as text, UTF-8 for strings, and Crockford
 * base32 for the recovery key a person writes down or saves in a password manager.
 */

/**
 * Bytes as base64url text with no padding (RFC 4648 section 5), safe in JSON and URLs.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export const toBase64Url = (bytes) => {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * Base64url text (padding optional) back to bytes. Throws on anything that isn't base64url.
 * @param {string} text
 * @returns {Uint8Array}
 */
export const fromBase64Url = (text) => {
  const unpadded = String(text).replace(/=+$/, '')
  if (!/^[A-Za-z0-9_-]*$/.test(unpadded) || unpadded.length % 4 === 1) throw new Error('Not base64url text')
  const base64 = unpadded.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64 + '='.repeat((4 - base64.length % 4) % 4)), char => char.charCodeAt(0))
}

/**
 * A string as UTF-8 bytes; bytes are returned as they are.
 * @param {string|Uint8Array} value
 * @returns {Uint8Array}
 */
export const toBytes = (value) => typeof value === 'string' ? new TextEncoder().encode(value) : value

/**
 * UTF-8 bytes as a string.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export const fromUtf8 = (bytes) => new TextDecoder().decode(bytes)

// Crockford base32: no I, L, O or U, so the code is hard to misread when written down
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/**
 * Bytes as Crockford base32 in dash-separated groups of four: "7ZQ4-K0D2-...". 32 bytes make 52 characters.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export const toCrockford = (bytes) => {
  let bits = 0
  let value = 0
  let text = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      text += CROCKFORD[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
    value &= (1 << bits) - 1
  }
  if (bits > 0) text += CROCKFORD[(value << (5 - bits)) & 31]
  return text.match(/.{1,4}/g)?.join('-') ?? ''
}

/**
 * Crockford base32 back to bytes, forgiving the way people copy codes: any case, spaces and dashes, O for 0, I and L
 * for 1. Throws on other characters, on the wrong length, or when the unused last bits aren't zero (a typo).
 * @param {string} text
 * @param {number} length - how many bytes the text must hold
 * @returns {Uint8Array}
 */
export const fromCrockford = (text, length) => {
  const clean = String(text).toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  if (clean.length !== Math.ceil(length * 8 / 5)) throw new Error(`Expected ${Math.ceil(length * 8 / 5)} characters, got ${clean.length}`)
  const bytes = new Uint8Array(length)
  let bits = 0
  let value = 0
  let index = 0
  for (const char of clean) {
    const digit = CROCKFORD.indexOf(char)
    if (digit < 0) throw new Error(`'${char}' is not a valid character`)
    value = (value << 5) | digit
    bits += 5
    if (bits >= 8) {
      bytes[index++] = (value >>> (bits - 8)) & 255
      bits -= 8
    }
    value &= (1 << bits) - 1
  }
  if (value !== 0) throw new Error('The last character doesn\'t fit: check for a typo')
  return bytes
}

/**
 * The crypto core of end-to-end encryption (WP-31, design in tm doc WP/security-design, D1, D2 and 8.1). WebCrypto
 * only, so the same code runs in the browser and in Node; no UI and no storage here.
 *
 * - Each user has one random **data key** (AES-256-GCM). It never leaves a device unwrapped.
 * - The server stores the data key only **wrapped**: once per passkey (from the WebAuthn PRF output), once by the
 *   **recovery key**, and once by a passphrase (from Argon2id) only where PRF isn't available. Each wrap's key comes
 *   from a secret of 32 bytes or more through HKDF-SHA-256, labelled with its kind.
 * - Records are encrypted with the data key under a **context** (for example "entry device-1 42"), so a box can't be
 *   moved to another place without failing.
 * - Each user also has an **inbox key pair** (X25519): the server keeps the public key and can seal data to it as it
 *   arrives (Garmin, overnight plans), but only the user's devices can open it. The private key is stored wrapped by
 *   the data key.
 *
 * Every stored box is a plain object with `v: 1`, so a later format can tell old boxes apart.
 */
import { fromBase64Url, toBase64Url, toBytes, toCrockford, fromCrockford } from './encoding.js'

const VERSION = 1
const APP = 'workout-planner'
const AES = { name: 'AES-GCM', length: 256 }
const IV_BYTES = 12
const RECOVERY_KEY_BYTES = 32

/**
 * The ways a data key can be wrapped (design D1, D2).
 * @type {Array<string>}
 */
export const WRAP_KINDS = ['passkey', 'recovery', 'passphrase']

const subtle = () => globalThis.crypto.subtle
const randomBytes = (length) => globalThis.crypto.getRandomValues(new Uint8Array(length))
const label = (...parts) => toBytes([APP, `v${VERSION}`, ...parts].join(' '))

const checkVersion = (box) => {
  if (!box || box.v !== VERSION) throw new Error(`Unknown box version: ${box?.v}`)
}

// WebCrypto reports a failed GCM check as a bare OperationError: give it a message that says what it means
const authenticated = async (work, message) => {
  try {
    return await work()
  } catch (error) {
    if (error?.name === 'OperationError') throw new Error(message)
    throw error
  }
}

/**
 * A new random data key: AES-256-GCM, extractable so it can be wrapped again for a new passkey.
 * @returns {Promise<CryptoKey>}
 */
export const generateDataKey = () => subtle().generateKey(AES, true, ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey'])

/**
 * The AES key that wraps a data key, from a secret (PRF output, recovery key, or Argon2id output) through HKDF-SHA-256.
 * The kind is in HKDF's info, so the same secret gives a different key for each kind.
 * @param {Uint8Array} secret - 32 bytes or more
 * @param {string} kind - one of WRAP_KINDS
 * @returns {Promise<CryptoKey>}
 */
export const deriveWrappingKey = async (secret, kind) => {
  if (!WRAP_KINDS.includes(kind)) throw new Error(`Unknown wrap kind: ${kind}`)
  if (!ArrayBuffer.isView(secret) || secret.byteLength < 32) throw new Error('A wrapping secret needs at least 32 bytes')
  const base = await subtle().importKey('raw', secret, 'HKDF', false, ['deriveKey'])
  return subtle().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: label('wrap', kind) },
    base,
    AES,
    false,
    ['wrapKey', 'unwrapKey']
  )
}

/**
 * The data key wrapped by a secret, for the server to store: `{ v, kind, iv, key }`. The user id is bound in as
 * additional data, so a wrap only unlocks for the account it was made for.
 * @param {CryptoKey} dataKey
 * @param {Uint8Array} secret - 32 bytes or more
 * @param {{kind: string, userId: string}} options
 * @returns {Promise<{v: number, kind: string, iv: string, key: string}>}
 */
export const wrapDataKey = async (dataKey, secret, { kind, userId }) => {
  const wrappingKey = await deriveWrappingKey(secret, kind)
  const iv = randomBytes(IV_BYTES)
  const wrapped = await subtle().wrapKey('raw', dataKey, wrappingKey, { name: 'AES-GCM', iv, additionalData: label('data-key', kind, userId) })
  return { v: VERSION, kind, iv: toBase64Url(iv), key: toBase64Url(new Uint8Array(wrapped)) }
}

/**
 * The data key back from a wrap and its secret. Throws "This secret doesn't unlock the data key" for a wrong secret,
 * another user's wrap, or a changed wrap.
 * @param {{v: number, kind: string, iv: string, key: string}} wrap
 * @param {Uint8Array} secret
 * @param {{userId: string}} options
 * @returns {Promise<CryptoKey>}
 */
export const unwrapDataKey = async (wrap, secret, { userId }) => {
  checkVersion(wrap)
  const wrappingKey = await deriveWrappingKey(secret, wrap.kind)
  return authenticated(
    () => subtle().unwrapKey(
      'raw',
      fromBase64Url(wrap.key),
      wrappingKey,
      { name: 'AES-GCM', iv: fromBase64Url(wrap.iv), additionalData: label('data-key', wrap.kind, userId) },
      AES,
      true,
      ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']
    ),
    'This secret doesn\'t unlock the data key'
  )
}

/**
 * A new recovery key, as text to show once at sign-up: 52 Crockford base32 characters in groups of four (256 bits).
 * @returns {string}
 */
export const generateRecoveryKey = () => toCrockford(randomBytes(RECOVERY_KEY_BYTES))

/**
 * A recovery key as typed or pasted, back to the secret for wrapDataKey/unwrapDataKey (kind 'recovery'). Forgives
 * case, spaces, dashes, O for 0 and I/L for 1; throws on a wrong length or character.
 * @param {string} text
 * @returns {Uint8Array}
 */
export const recoveryKeySecret = (text) => fromCrockford(text, RECOVERY_KEY_BYTES)

/**
 * Bytes or a string encrypted with the data key: `{ v, iv, data }`. The context (what and where this record is) is
 * bound in as additional data and must be given again to decrypt.
 * @param {CryptoKey} dataKey
 * @param {Uint8Array|string} plaintext
 * @param {string} context - for example "entry device-1 42"
 * @returns {Promise<{v: number, iv: string, data: string}>}
 */
export const encrypt = async (dataKey, plaintext, context) => {
  const iv = randomBytes(IV_BYTES)
  const data = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: label('record', context) }, dataKey, toBytes(plaintext))
  return { v: VERSION, iv: toBase64Url(iv), data: toBase64Url(new Uint8Array(data)) }
}

/**
 * A box from encrypt() back to bytes. Throws "This record can't be decrypted" for the wrong key or context, or a
 * changed box.
 * @param {CryptoKey} dataKey
 * @param {{v: number, iv: string, data: string}} box
 * @param {string} context
 * @returns {Promise<Uint8Array>}
 */
export const decrypt = async (dataKey, box, context) => {
  checkVersion(box)
  const plaintext = await authenticated(
    () => subtle().decrypt({ name: 'AES-GCM', iv: fromBase64Url(box.iv), additionalData: label('record', context) }, dataKey, fromBase64Url(box.data)),
    'This record can\'t be decrypted'
  )
  return new Uint8Array(plaintext)
}

/**
 * A new inbox key pair (X25519). The public key goes to the server (exportInboxPublicKey); the private key is stored
 * wrapped by the data key (wrapInboxPrivateKey).
 * @returns {Promise<CryptoKeyPair>}
 */
export const generateInboxKeyPair = () => subtle().generateKey({ name: 'X25519' }, true, ['deriveBits'])

/**
 * The inbox public key as base64url text (32 raw bytes), for the server.
 * @param {CryptoKey} publicKey
 * @returns {Promise<string>}
 */
export const exportInboxPublicKey = async (publicKey) => toBase64Url(new Uint8Array(await subtle().exportKey('raw', publicKey)))

/**
 * The inbox private key wrapped by the data key, for the server to store: `{ v, iv, key }`.
 * @param {CryptoKey} privateKey
 * @param {CryptoKey} dataKey
 * @param {{userId: string}} options
 * @returns {Promise<{v: number, iv: string, key: string}>}
 */
export const wrapInboxPrivateKey = async (privateKey, dataKey, { userId }) => {
  const iv = randomBytes(IV_BYTES)
  const wrapped = await subtle().wrapKey('pkcs8', privateKey, dataKey, { name: 'AES-GCM', iv, additionalData: label('inbox-key', userId) })
  return { v: VERSION, iv: toBase64Url(iv), key: toBase64Url(new Uint8Array(wrapped)) }
}

/**
 * The inbox private key back from its wrap (not extractable: it only opens inbox boxes).
 * @param {{v: number, iv: string, key: string}} wrap
 * @param {CryptoKey} dataKey
 * @param {{userId: string}} options
 * @returns {Promise<CryptoKey>}
 */
export const unwrapInboxPrivateKey = async (wrap, dataKey, { userId }) => {
  checkVersion(wrap)
  return authenticated(
    () => subtle().unwrapKey(
      'pkcs8',
      fromBase64Url(wrap.key),
      dataKey,
      { name: 'AES-GCM', iv: fromBase64Url(wrap.iv), additionalData: label('inbox-key', userId) },
      { name: 'X25519' },
      false,
      ['deriveBits']
    ),
    'This data key doesn\'t unlock the inbox key'
  )
}

// The AES key of one inbox box: HKDF over the X25519 shared secret, salted with the box's one-time public key
const inboxBoxKey = async (sharedSecret, ephemeralPublic, usage) => {
  const base = await subtle().importKey('raw', sharedSecret, 'HKDF', false, ['deriveKey'])
  return subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: ephemeralPublic, info: label('inbox') }, base, AES, false, [usage])
}

/**
 * Seal bytes or a string to a user's inbox public key: `{ v, epk, iv, data }`. Anyone with the public key can seal
 * (the server, as data arrives); only the private key opens it. A one-time key pair per box, so boxes don't link.
 * @param {string} publicKey - from exportInboxPublicKey
 * @param {Uint8Array|string} plaintext
 * @param {string} context - for example "garmin 2026-12-10", bound in as additional data
 * @returns {Promise<{v: number, epk: string, iv: string, data: string}>}
 */
export const seal = async (publicKey, plaintext, context) => {
  const recipient = await subtle().importKey('raw', fromBase64Url(publicKey), { name: 'X25519' }, false, [])
  const ephemeral = await subtle().generateKey({ name: 'X25519' }, true, ['deriveBits'])
  const shared = await subtle().deriveBits({ name: 'X25519', public: recipient }, ephemeral.privateKey, 256)
  const epk = new Uint8Array(await subtle().exportKey('raw', ephemeral.publicKey))
  const key = await inboxBoxKey(shared, epk, 'encrypt')
  const iv = randomBytes(IV_BYTES)
  const data = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: label('inbox', context) }, key, toBytes(plaintext))
  return { v: VERSION, epk: toBase64Url(epk), iv: toBase64Url(iv), data: toBase64Url(new Uint8Array(data)) }
}

/**
 * Open an inbox box with the private key. Throws "This inbox box can't be opened" for another user's key, the wrong
 * context, or a changed box.
 * @param {CryptoKey} privateKey - from unwrapInboxPrivateKey
 * @param {{v: number, epk: string, iv: string, data: string}} box
 * @param {string} context
 * @returns {Promise<Uint8Array>}
 */
export const open = async (privateKey, box, context) => {
  checkVersion(box)
  const epk = fromBase64Url(box.epk)
  const ephemeral = await subtle().importKey('raw', epk, { name: 'X25519' }, false, [])
  const plaintext = await authenticated(async () => {
    const shared = await subtle().deriveBits({ name: 'X25519', public: ephemeral }, privateKey, 256)
    const key = await inboxBoxKey(shared, epk, 'decrypt')
    return subtle().decrypt({ name: 'AES-GCM', iv: fromBase64Url(box.iv), additionalData: label('inbox', context) }, key, fromBase64Url(box.data))
  }, 'This inbox box can\'t be opened')
  return new Uint8Array(plaintext)
}

/**
 * @jest-environment node
 */
import { createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey, diffieHellman, hkdfSync } from 'crypto'
import { fromBase64Url, fromUtf8, toBase64Url, toBytes, toCrockford } from './encoding.js'
import {
  WRAP_KINDS,
  decrypt,
  deriveWrappingKey,
  encrypt,
  exportInboxPublicKey,
  formatRecoveryKey,
  generateDataKey,
  generateInboxKeyPair,
  generateRecoveryKey,
  open,
  recoveryKeySecret,
  seal,
  unwrapDataKey,
  unwrapInboxPrivateKey,
  wrapDataKey,
  wrapInboxPrivateKey
} from './cryptoCore.js'

const hex = (text) => Uint8Array.from(Buffer.from(text, 'hex'))
const filled = (length, start = 1) => Uint8Array.from({ length }, (_, index) => (start + index) & 255)
const rawKey = async (key) => new Uint8Array(await globalThis.crypto.subtle.exportKey('raw', key))

// Node's own crypto module (OpenSSL), as a second implementation to check the WebCrypto code against
const nodeSeal = (key, iv, aad, plaintext) => {
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(aad)
  return new Uint8Array(Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]))
}
const nodeOpen = (key, iv, aad, sealed) => {
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAAD(aad)
  decipher.setAuthTag(sealed.subarray(sealed.length - 16))
  return new Uint8Array(Buffer.concat([decipher.update(sealed.subarray(0, sealed.length - 16)), decipher.final()]))
}
const nodeHkdf = (secret, salt, info) => new Uint8Array(hkdfSync('sha256', secret, salt, info, 32))

// RFC 7748 section 6.1: Alice's and Bob's X25519 keys and their shared secret
const RFC7748 = {
  alicePrivate: '77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a',
  alicePublic: '8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a',
  bobPrivate: '5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb',
  bobPublic: 'de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f',
  shared: '4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742'
}
const x25519Private = (privateHex, publicHex) => createPrivateKey({
  key: { kty: 'OKP', crv: 'X25519', d: Buffer.from(privateHex, 'hex').toString('base64url'), x: Buffer.from(publicHex, 'hex').toString('base64url') },
  format: 'jwk'
})

describe('data key wraps', () => {
  const secret = filled(32)
  const userId = 'user-1'

  test.each(WRAP_KINDS)('a %s wrap unwraps to the same data key', async (kind) => {
    const dataKey = await generateDataKey()
    const wrap = await wrapDataKey(dataKey, secret, { kind, userId })
    expect(Object.keys(wrap)).toEqual(['v', 'kind', 'iv', 'key'])
    expect(wrap).toMatchObject({ v: 1, kind })
    expect(await rawKey(await unwrapDataKey(wrap, secret, { userId, extractable: true }))).toEqual(await rawKey(dataKey))
  })

  test('an unwrapped data key works but can\'t be exported unless asked for (only adding a passkey needs it)', async () => {
    const dataKey = await generateDataKey()
    const wrap = await wrapDataKey(dataKey, secret, { kind: 'passkey', userId })
    const unlocked = await unwrapDataKey(wrap, secret, { userId })
    expect(unlocked.extractable).toBe(false)
    await expect(globalThis.crypto.subtle.exportKey('raw', unlocked)).rejects.toThrow()
    await expect(wrapDataKey(unlocked, filled(32, 9), { kind: 'passkey', userId })).rejects.toThrow()
    expect(fromUtf8(await decrypt(unlocked, await encrypt(dataKey, 'still works', 'x'), 'x'))).toBe('still works')
    // Adding a passkey: unwrap once as extractable, wrap for the new passkey
    const forNewPasskey = await unwrapDataKey(wrap, secret, { userId, extractable: true })
    const newWrap = await wrapDataKey(forNewPasskey, filled(32, 9), { kind: 'passkey', userId })
    expect(await rawKey(await unwrapDataKey(newWrap, filled(32, 9), { userId, extractable: true }))).toEqual(await rawKey(dataKey))
  })

  test('two wraps of the same key differ (a fresh IV each time)', async () => {
    const dataKey = await generateDataKey()
    const first = await wrapDataKey(dataKey, secret, { kind: 'passkey', userId })
    const second = await wrapDataKey(dataKey, secret, { kind: 'passkey', userId })
    expect(first.iv).not.toBe(second.iv)
    expect(first.key).not.toBe(second.key)
  })

  test('the wrong secret, another user, another kind, or a changed wrap all fail with one message', async () => {
    const dataKey = await generateDataKey()
    const wrap = await wrapDataKey(dataKey, secret, { kind: 'passkey', userId })
    const failure = 'This secret doesn\'t unlock the data key'
    await expect(unwrapDataKey(wrap, filled(32, 2), { userId })).rejects.toThrow(failure)
    await expect(unwrapDataKey(wrap, secret, { userId: 'user-2' })).rejects.toThrow(failure)
    await expect(unwrapDataKey({ ...wrap, kind: 'recovery' }, secret, { userId })).rejects.toThrow(failure)
    const changed = fromBase64Url(wrap.key)
    changed[0] ^= 1
    await expect(unwrapDataKey({ ...wrap, key: toBase64Url(changed) }, secret, { userId })).rejects.toThrow(failure)
  })

  test('refuses a short secret, an unknown kind and an unknown version', async () => {
    await expect(deriveWrappingKey(filled(31), 'passkey')).rejects.toThrow('at least 32 bytes')
    await expect(deriveWrappingKey(secret, 'pin')).rejects.toThrow('Unknown wrap kind: pin')
    // Not until Argon2id and a field for its salt and settings
    await expect(wrapDataKey(await generateDataKey(), secret, { kind: 'passphrase', userId })).rejects.toThrow('Unknown wrap kind: passphrase')
    await expect(unwrapDataKey({ v: 2, kind: 'passkey', iv: '', key: '' }, secret, { userId })).rejects.toThrow('Unknown box version: 2')
  })

  test('matches Node\'s HKDF and AES-GCM both ways: the format is fixed, not just self-consistent', async () => {
    const dataKeyBytes = filled(32, 100)
    const iv = filled(12, 200)
    const wrappingKey = nodeHkdf(secret, new Uint8Array(0), 'workout-planner v1 wrap recovery')
    const aad = toBytes('workout-planner v1 data-key recovery user-1')
    // Made by Node, opened by the module
    const fromNode = { v: 1, kind: 'recovery', iv: toBase64Url(iv), key: toBase64Url(nodeSeal(wrappingKey, iv, aad, dataKeyBytes)) }
    const dataKey = await unwrapDataKey(fromNode, secret, { userId, extractable: true })
    expect(await rawKey(dataKey)).toEqual(dataKeyBytes)
    // Made by the module, opened by Node
    const fromModule = await wrapDataKey(dataKey, secret, { kind: 'recovery', userId })
    expect(nodeOpen(wrappingKey, fromBase64Url(fromModule.iv), aad, fromBase64Url(fromModule.key))).toEqual(dataKeyBytes)
  })
})

describe('recovery key', () => {
  const alphabet = '[0-9A-HJKMNP-TV-Z]'

  test('is 55 characters in groups of four, and its secret wraps and unwraps the data key', async () => {
    const recoveryKey = await generateRecoveryKey()
    expect(recoveryKey).toMatch(new RegExp(`^(${alphabet}{4}-){13}${alphabet}{3}$`))
    const dataKey = await generateDataKey()
    const wrap = await wrapDataKey(dataKey, await recoveryKeySecret(recoveryKey), { kind: 'recovery', userId: 'user-1' })
    // Typed back by hand: lower case, spaces instead of dashes
    const typed = recoveryKey.toLowerCase().replace(/-/g, ' ')
    const unlocked = await unwrapDataKey(wrap, await recoveryKeySecret(typed), { userId: 'user-1', extractable: true })
    expect(await rawKey(unlocked)).toEqual(await rawKey(dataKey))
  })

  test('each one is new', async () => {
    expect(await generateRecoveryKey()).not.toBe(await generateRecoveryKey())
  })

  test('is the secret plus the first 2 bytes of its SHA-256, as Node computes it', async () => {
    const secret = filled(32)
    const check = createHash('sha256').update(secret).digest().subarray(0, 2)
    expect(await formatRecoveryKey(secret)).toBe(toCrockford(Uint8Array.from([...secret, ...check])))
    expect(await recoveryKeySecret(await formatRecoveryKey(secret))).toEqual(secret)
  })

  test('a changed character or a swapped pair is a typo, caught before any unwrap; so is a wrong length', async () => {
    const text = (await formatRecoveryKey(filled(32))).replace(/-/g, '')
    const changed = text.slice(0, 10) + (text[10] === 'A' ? 'B' : 'A') + text.slice(11)
    const pair = [...Array(text.length - 1).keys()].find(index => text[index] !== text[index + 1])
    const swapped = text.slice(0, pair) + text[pair + 1] + text[pair] + text.slice(pair + 2)
    await expect(recoveryKeySecret(changed)).rejects.toThrow('This recovery key has a typo')
    await expect(recoveryKeySecret(swapped)).rejects.toThrow('This recovery key has a typo')
    await expect(recoveryKeySecret(text.slice(0, -1))).rejects.toThrow('Expected 55 characters, got 54')
    await expect(formatRecoveryKey(filled(31))).rejects.toThrow('A recovery key secret is 32 bytes')
  })
})

describe('records', () => {
  test('encrypt and decrypt a string under a context', async () => {
    const dataKey = await generateDataKey()
    const box = await encrypt(dataKey, '{"reps":8}', 'entry device-1 42')
    expect(Object.keys(box)).toEqual(['v', 'iv', 'data'])
    expect(fromUtf8(await decrypt(dataKey, box, 'entry device-1 42'))).toBe('{"reps":8}')
  })

  test('another key, another context or a changed box fail', async () => {
    const dataKey = await generateDataKey()
    const box = await encrypt(dataKey, filled(64), 'entry device-1 42')
    const failure = 'This record can\'t be decrypted'
    await expect(decrypt(await generateDataKey(), box, 'entry device-1 42')).rejects.toThrow(failure)
    await expect(decrypt(dataKey, box, 'entry device-1 43')).rejects.toThrow(failure)
    const changed = fromBase64Url(box.data)
    changed[changed.length - 1] ^= 1
    await expect(decrypt(dataKey, { ...box, data: toBase64Url(changed) }, 'entry device-1 42')).rejects.toThrow(failure)
  })

  test('Node opens what the module encrypts', async () => {
    const dataKey = await generateDataKey()
    const box = await encrypt(dataKey, 'bench 3x5', 'entry device-1 1')
    const opened = nodeOpen(await rawKey(dataKey), fromBase64Url(box.iv), toBytes('workout-planner v1 record entry device-1 1'), fromBase64Url(box.data))
    expect(fromUtf8(opened)).toBe('bench 3x5')
  })
})

describe('inbox', () => {
  test('seal to the public key, open with the private key after it was wrapped and unwrapped by the data key', async () => {
    const dataKey = await generateDataKey()
    const { publicKey, privateKey } = await generateInboxKeyPair()
    const published = await exportInboxPublicKey(publicKey)
    expect(fromBase64Url(published)).toHaveLength(32)
    const stored = await wrapInboxPrivateKey(privateKey, dataKey, { userId: 'user-1' })
    const box = await seal(published, '{"weight":82.4}', 'garmin 2026-12-10')
    expect(Object.keys(box)).toEqual(['v', 'epk', 'iv', 'data'])
    const unwrapped = await unwrapInboxPrivateKey(stored, dataKey, { userId: 'user-1' })
    expect(fromUtf8(await open({ privateKey: unwrapped, publicKey: published }, box, 'garmin 2026-12-10'))).toBe('{"weight":82.4}')
  })

  test('each box has its own one-time key, so two boxes to one user don\'t link', async () => {
    const { publicKey } = await generateInboxKeyPair()
    const published = await exportInboxPublicKey(publicKey)
    const [first, second] = await Promise.all([seal(published, 'a', 'x'), seal(published, 'a', 'x')])
    expect(first.epk).not.toBe(second.epk)
  })

  test('another user\'s key, another context or a changed box fail; so does the wrong data key for the private key', async () => {
    const mine = await generateInboxKeyPair()
    const theirs = await generateInboxKeyPair()
    const minePublic = await exportInboxPublicKey(mine.publicKey)
    const theirsPublic = await exportInboxPublicKey(theirs.publicKey)
    const inbox = { privateKey: mine.privateKey, publicKey: minePublic }
    const box = await seal(minePublic, 'plan', 'plan 7')
    const failure = 'This inbox box can\'t be opened'
    expect(fromUtf8(await open(inbox, box, 'plan 7'))).toBe('plan')
    await expect(open({ privateKey: theirs.privateKey, publicKey: theirsPublic }, box, 'plan 7')).rejects.toThrow(failure)
    await expect(open(inbox, box, 'plan 8')).rejects.toThrow(failure)
    // The box is tied to the recipient's public key too, not just the shared secret
    await expect(open({ ...inbox, publicKey: theirsPublic }, box, 'plan 7')).rejects.toThrow(failure)
    const changed = fromBase64Url(box.data)
    changed[0] ^= 1
    await expect(open(inbox, { ...box, data: toBase64Url(changed) }, 'plan 7')).rejects.toThrow(failure)
    // A one-time key cut short is a changed box too, with the same message
    await expect(open(inbox, { ...box, epk: toBase64Url(fromBase64Url(box.epk).subarray(0, 31)) }, 'plan 7')).rejects.toThrow(failure)
    const stored = await wrapInboxPrivateKey(mine.privateKey, await generateDataKey(), { userId: 'user-1' })
    await expect(unwrapInboxPrivateKey(stored, await generateDataKey(), { userId: 'user-1' })).rejects.toThrow('doesn\'t unlock the inbox key')
  })

  test('opens a box Node sealed with RFC 7748\'s keys (Alice\'s as the one-time key, to Bob; HKDF salt = both public keys)', async () => {
    const alice = x25519Private(RFC7748.alicePrivate, RFC7748.alicePublic)
    const bob = x25519Private(RFC7748.bobPrivate, RFC7748.bobPublic)
    const shared = diffieHellman({ privateKey: alice, publicKey: createPublicKey(bob) })
    expect(Buffer.from(shared).toString('hex')).toBe(RFC7748.shared)
    const epk = hex(RFC7748.alicePublic)
    const key = nodeHkdf(shared, Buffer.concat([epk, hex(RFC7748.bobPublic)]), 'workout-planner v1 inbox')
    const iv = filled(12, 50)
    const box = {
      v: 1,
      epk: toBase64Url(epk),
      iv: toBase64Url(iv),
      data: toBase64Url(nodeSeal(key, iv, toBytes('workout-planner v1 inbox garmin 2026-12-10'), toBytes('82.4 kg')))
    }
    const bobKey = await globalThis.crypto.subtle.importKey('pkcs8', bob.export({ format: 'der', type: 'pkcs8' }), { name: 'X25519' }, false, ['deriveBits'])
    expect(fromUtf8(await open({ privateKey: bobKey, publicKey: toBase64Url(hex(RFC7748.bobPublic)) }, box, 'garmin 2026-12-10'))).toBe('82.4 kg')
  })
})

import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto'

const sha256 = (data: Buffer | string): Buffer => createHash('sha256').update(data).digest()
const PRESENT = 1
const VERIFIED = 4
const HAS_KEY = 64

/** What a test can make it do wrong. */
export type Wrong = { origin?: string, domain?: string, flags?: number, counter?: number }

/** A passkey made of code: it answers like a phone or a browser would, for the site https://app.example. */
export const softPasskey = (id = randomBytes(16)) => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const jwk = publicKey.export({ format: 'jwk' })
  const base = { id: id.toString('base64url'), rawId: id.toString('base64url'), type: 'public-key', clientExtensionResults: {} }
  const clientData = (type: string, challenge: string, origin = 'https://app.example'): Buffer =>
    Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }))
  const siteData = ({ domain = 'app.example', flags = PRESENT | VERIFIED, counter = 0 }: Wrong, extra = 0): Buffer => {
    const count = Buffer.alloc(4)
    count.writeUInt32BE(counter)
    return Buffer.concat([sha256(domain), Buffer.from([flags | extra]), count])
  }
  return {
    id: base.id,
    make: (challenge: string, wrong: Wrong = {}) => {
      // The public key in COSE: {1: 2, 3: -7, -1: 1, -2: x, -3: y}
      const key = Buffer.concat([
        Buffer.from('a5010203262001215820', 'hex'), Buffer.from(jwk.x ?? '', 'base64url'),
        Buffer.from('225820', 'hex'), Buffer.from(jwk.y ?? '', 'base64url')])
      const data = Buffer.concat([siteData(wrong, HAS_KEY), Buffer.alloc(16), Buffer.from([0, id.length]), id, key])
      // {fmt: "none", attStmt: {}, authData: data}, in CBOR
      const object = Buffer.concat([
        Buffer.from('a363666d74646e6f6e656761747453746d74a068617574684461746158', 'hex'), Buffer.from([data.length]), data])
      return {
        ...base,
        response: {
          clientDataJSON: clientData('webauthn.create', challenge, wrong.origin).toString('base64url'),
          attestationObject: object.toString('base64url')
        }
      }
    },
    use: (challenge: string, wrong: Wrong = {}) => {
      const client = clientData('webauthn.get', challenge, wrong.origin)
      const data = siteData(wrong)
      return {
        ...base,
        response: {
          clientDataJSON: client.toString('base64url'),
          authenticatorData: data.toString('base64url'),
          signature: sign('sha256', Buffer.concat([data, sha256(client)]), privateKey).toString('base64url')
        }
      }
    }
  }
}

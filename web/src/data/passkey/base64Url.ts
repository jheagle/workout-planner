import { fromBase64 } from '../sync/fromBase64'
import { toBase64 } from '../sync/toBase64'

/** Bytes as base64url text, which is how passkeys' parts are written. */
export const toBase64Url = (bytes: ArrayBuffer): string =>
  toBase64(new Uint8Array(bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

/** The bytes back. */
export const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> => fromBase64(text.replaceAll('-', '+').replaceAll('_', '/'))

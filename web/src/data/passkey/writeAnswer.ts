import { toBase64Url } from './base64Url'
import type { PasskeyAnswer } from './types'

/**
 * What a passkey answered, to send to the server. Written out here and not with the browser's own toJSON, because that one
 * includes the secret. Some password managers don't have it either.
 */
export const writeAnswer = ({ id, rawId, type, response }: PublicKeyCredential): PasskeyAnswer => {
  const parts: Record<string, ArrayBuffer> = { clientDataJSON: response.clientDataJSON }
  if ('attestationObject' in response) parts.attestationObject = (response as AuthenticatorAttestationResponse).attestationObject
  if ('signature' in response) {
    const { authenticatorData, signature } = response as AuthenticatorAssertionResponse
    Object.assign(parts, { authenticatorData, signature })
  }
  return {
    id, rawId: toBase64Url(rawId), type, clientExtensionResults: {},
    response: Object.fromEntries(Object.entries(parts).map(([name, bytes]) => [name, toBase64Url(bytes)]))
  }
}

import { lockDataKey } from '../key/lockDataKey'
import type { KeyServer } from '../key/types'
import { readDevice } from '../store/readDevice'
import { withStore } from '../store/withStore'
import { fromBase64Url } from './base64Url'
import { askSecret, readSecret } from './readSecret'
import type { PasskeyServer } from './types'
import { writeAnswer } from './writeAnswer'

/** What the passkey signs with: ES256, or RS256 for Windows Hello. */
const ALGORITHMS: PublicKeyCredentialParameters[] = [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }]

/** Use a new passkey once more, for the secret some only make then. Null when that doesn't work out: then it only signs in. */
const askAgain = async (id: ArrayBuffer): Promise<Uint8Array<ArrayBuffer> | null> => {
  const used = await navigator.credentials.get({
    publicKey: {
      // Not for signing in, so nobody checks this one
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id }], userVerification: 'required', extensions: askSecret()
    }
  }).catch(() => null)
  return used && readSecret(used as PublicKeyCredential)
}

/**
 * Make a passkey for the account this device is signed in to, and lock the data key with its secret if it has one. Call it
 * right after a tap: browsers only allow it then.
 * @param email - Whose, to show in the browser's list.
 * @returns Whether it opens the workouts as well, or only signs in.
 * @throws When the user stops it, there's one for this account in the same place, or the server can't keep it.
 */
export const addPasskey = async (email: string, passkeys: PasskeyServer, keys: KeyServer): Promise<boolean> => {
  const [{ account }, device, challenge, kept] = await Promise.all([
    keys.find(), withStore('readonly', readDevice), passkeys.challenge(), passkeys.list()])
  if (!device || device.account !== account) throw new Error("This device doesn't have the account's key")
  const made = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'Relevo Fit' },
      user: { id: new TextEncoder().encode(account), name: email, displayName: email },
      pubKeyCredParams: ALGORITHMS,
      excludeCredentials: kept.map(({ id }) => ({ type: 'public-key', id: fromBase64Url(id) })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      extensions: askSecret()
    }
  }) as PublicKeyCredential | null
  if (!made) throw new Error('The browser made no passkey')
  const secret = readSecret(made) ?? (made.getClientExtensionResults().prf?.enabled ? await askAgain(made.rawId) : null)
  await passkeys.add(writeAnswer(made), secret && await lockDataKey(device, secret, account, 'passkey'))
  return secret !== null
}

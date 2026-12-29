import { takeDataKey } from '../key/takeDataKey'
import { askSecret, readSecret } from './readSecret'
import type { PasskeyServer } from './types'
import { writeAnswer } from './writeAnswer'

/**
 * Sign this device in with a passkey the user picks, and open the account's workouts with it when it can. If it can't, the
 * recovery key still does (findKeyState).
 * @returns Who that is.
 * @throws When the user stops it, or the server doesn't take it.
 */
export const signInWithPasskey = async (server: PasskeyServer): Promise<string> => {
  const used = await navigator.credentials.get({
    publicKey: { challenge: await server.challenge(), userVerification: 'required', extensions: askSecret() }
  }) as PublicKeyCredential | null
  if (!used) throw new Error('The browser gave no passkey')
  const { email, account, lock } = await server.signIn(writeAnswer(used))
  const secret = readSecret(used)
  // They're signed in by now, whatever happens here. The Account card says what's left to do
  if (lock && secret) await takeDataKey(lock, secret, account, 'passkey').catch(() => false)
  return email
}

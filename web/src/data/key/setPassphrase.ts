import { readDevice } from '../store/readDevice'
import { withStore } from '../store/withStore'
import { cleanPassphrase } from './cleanPassphrase'
import { lockDataKey } from './lockDataKey'
import { COST, SHORTEST } from './passphrase'
import { stretchPassphrase } from './stretchPassphrase'
import type { PassphraseServer } from './types'

/**
 * Lock the account's data key with a passphrase too, for a new device whose passkey can't open it. It takes the place of an
 * earlier passphrase. Only on a device that has the account's key.
 * @param text - The passphrase, as typed.
 * @param server - Where the locked key is kept.
 * @returns False when it's too short. Then nothing has changed.
 * @throws {ServerRefusal} With status 409 when the account has no recovery key.
 */
export const setPassphrase = async (text: string, server: PassphraseServer): Promise<boolean> => {
  if (Array.from(cleanPassphrase(text)).length < SHORTEST) return false
  const [{ account }, device] = await Promise.all([server.find(), withStore('readonly', readDevice)])
  if (device?.account !== account) throw new Error("This device doesn't have the account's key")
  const stretch = { ...COST, salt: crypto.getRandomValues(new Uint8Array(16)) }
  await server.keep({ ...stretch, ...await lockDataKey(device, await stretchPassphrase(text, stretch), account, 'passphrase') })
  return true
}

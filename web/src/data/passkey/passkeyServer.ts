import type { UUID } from '../../../../core/src/records/types'
import { askServer, postToServer } from '../sync/askServer'
import { fromBase64 } from '../sync/fromBase64'
import { toBase64 } from '../sync/toBase64'
import { fromBase64Url } from './base64Url'
import type { PasskeyServer } from './types'

type SentPasskey = { id: string, canUnlock: boolean, createdAt: string, lastUsed: string | null }
type SentSignIn = { email: string, account: UUID, lock: { iv: string, data: string } | null }

/**
 * The sync server's part that keeps passkeys.
 * @param address - Without a slash at the end, for example `/sync`.
 */
export const passkeyServer = (address: string): PasskeyServer => ({
  challenge: async () => fromBase64Url((await postToServer(`${address}/passkeys/challenge`, {}) as { challenge: string }).challenge),
  list: async () => (await askServer(`${address}/passkeys`) as { passkeys: SentPasskey[] }).passkeys.map(({ id, canUnlock, createdAt, lastUsed }) =>
    ({ id, canUnlock, createdAt: new Date(createdAt), lastUsed: lastUsed === null ? null : new Date(lastUsed) })),
  add: async (passkey, lock) => {
    await postToServer(`${address}/passkeys`, { passkey, lock: lock && { iv: toBase64(lock.iv), data: toBase64(new Uint8Array(lock.data)) } })
  },
  remove: async id => { await askServer(`${address}/passkeys?id=${encodeURIComponent(id)}`, { method: 'DELETE' }) },
  signIn: async (passkey, isShared) => {
    const { email, account, lock } = await postToServer(`${address}/session`, isShared ? { passkey, isShared } : { passkey }) as SentSignIn
    return { email, account, lock: lock && { iv: fromBase64(lock.iv), data: fromBase64(lock.data).buffer } }
  }
})

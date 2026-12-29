import type { UUID } from '../../../../core/src/records/types'
import { askServer, postToServer } from '../sync/askServer'
import { fromBase64 } from '../sync/fromBase64'
import { toBase64 } from '../sync/toBase64'
import type { PassphraseServer } from './types'

type Answer = { account: UUID, passphrase?: { salt: string, memory: number, passes: number, iv: string, data: string } | null }

/**
 * The sync server's part that keeps the data key locked with a passphrase (sync/README.md).
 * @param address - Without a slash at the end, for example `/sync`.
 */
export const passphraseServer = (address: string): PassphraseServer => ({
  find: async () => {
    // A server from before WP-42 doesn't say anything about it
    const { account, passphrase: lock } = await askServer(`${address}/key`) as Answer
    return { account, lock: lock ? { ...lock, salt: fromBase64(lock.salt), iv: fromBase64(lock.iv), data: fromBase64(lock.data).buffer } : null }
  },
  keep: async ({ salt, memory, passes, iv, data }) => {
    await postToServer(`${address}/key/passphrase`, { salt: toBase64(salt), memory, passes, iv: toBase64(iv), data: toBase64(new Uint8Array(data)) })
  },
  forget: async () => { await askServer(`${address}/key/passphrase`, { method: 'DELETE' }) }
})

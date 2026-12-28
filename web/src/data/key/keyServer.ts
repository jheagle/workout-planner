import type { UUID } from '../../../../core/src/records/types'
import { askServer, postToServer } from '../sync/askServer'
import { fromBase64 } from '../sync/fromBase64'
import { toBase64 } from '../sync/toBase64'
import type { KeyServer } from './types'

/**
 * The sync server's part that keeps the locked key (sync/README.md).
 * @param address - Without a slash at the end, for example `/sync`.
 */
export const keyServer = (address: string): KeyServer => ({
  find: async () => {
    const { account, lock } = await askServer(`${address}/key`) as { account: UUID, lock: { iv: string, data: string } | null }
    return { account, lock: lock && { iv: fromBase64(lock.iv), data: fromBase64(lock.data).buffer } }
  },
  keep: async ({ iv, data }) => { await postToServer(`${address}/key`, { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) }) }
})

import type { UUID } from '../../../../core/src/records/types'
import type { Sealed, StoredDevice } from '../store/types'
import { unwrapDataKey } from '../store/unwrapDataKey'
import { accountCipher, accountLock } from './accountLock'
import type { LockKind } from './accountLock'

/** This device's data key, locked for the account's other devices. */
export const lockDataKey = async (device: StoredDevice, secret: Uint8Array<ArrayBuffer>, account: UUID, kind: LockKind): Promise<Sealed> => {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.wrapKey('raw', await unwrapDataKey(device, true), await accountLock(secret, kind), accountCipher(iv, account, kind))
  return { iv, data }
}

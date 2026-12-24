import { readSnapshot } from '../../../../core/src/changes/readSnapshot'
import { replay } from '../../../../core/src/changes/replay'
import type { Change, LogState, Snapshot } from '../../../../core/src/changes/types'
import { requestResult } from '../entries/requestResult'
import { labels } from './labels'
import { unseal } from './unseal'
import { withStore } from './withStore'
import type { StoredChange, StoredDevice, StoredSnapshot, Unlocked } from './types'

/** The log as it's stored now, and what compact needs to know about how it's stored. */
export type LoadedLog = { state: LogState, changes: number, snapshotVersion: number }

/**
 * Read and decrypt everything on this device.
 * @throws When something is missing or altered, or a newer version of the app wrote it.
 */
export const loadLog = async ({ device, key }: Unlocked): Promise<LoadedLog> => {
  // One transaction, so another tab can't change anything in between
  const [snapshot, changes, stored] = await withStore('readonly', transaction => Promise.all([
    requestResult(transaction.objectStore('snapshot').get('this') as IDBRequest<StoredSnapshot | undefined>),
    requestResult(transaction.objectStore('changes').getAll() as IDBRequest<StoredChange[]>),
    requestResult(transaction.objectStore('device').get('this') as IDBRequest<StoredDevice | undefined>)
  ]))
  const start = snapshot && readSnapshot(await unseal(key, labels.snapshot(snapshot), snapshot) as Snapshot)
  const plain = await Promise.all(changes.map(change => unseal(key, labels.change(change), change)))
  const state = await replay(plain as Change[], start)
  // The chain shows a gap in the middle, but not that its end is gone
  if ((state.heads.get(device)?.number ?? 0) !== stored?.last) throw new Error('The newest changes on this device are missing')
  return { state, changes: changes.length, snapshotVersion: snapshot?.version ?? 0 }
}

import { replay } from '../../../../core/src/changes/replay'
import type { Change } from '../../../../core/src/changes/types'
import { requestResult } from '../entries/requestResult'
import { labels } from '../store/labels'
import { loadLog } from '../store/loadLog'
import { unseal } from '../store/unseal'
import { withStore } from '../store/withStore'
import type { StoredChange, StoredDevice, SyncPoint, Unlocked } from '../store/types'
import type { PlacedChange, SyncServer } from './types'

/** What goes in one request, well inside the server's limits (sync/src/entries/limits.ts): base64 adds a third. */
const MOST_CHANGES = 400
const MOST_BYTES = 1024 * 1024

type Stored = StoredDevice & { sync: SyncPoint }

const readDevice = async (transaction: IDBTransaction, { device }: Unlocked): Promise<Stored> => {
  const stored = await requestResult(transaction.objectStore('device').get('this') as IDBRequest<StoredDevice | undefined>)
  if (stored?.device !== device || !stored.sync) throw new Error('The data on this device was deleted or moved to a new log. Load the page again')
  return stored as Stored
}

/** As many of the changes as fit in one request, always at least one. */
const firstOnes = (changes: readonly StoredChange[]): StoredChange[] => {
  const fit: StoredChange[] = []
  let bytes = 0
  for (const change of changes.slice(0, MOST_CHANGES)) {
    bytes += change.data.byteLength
    if (fit.length && bytes > MOST_BYTES) break
    fit.push(change)
  }
  return fit
}

const sendChanges = async (unlocked: Unlocked, server: SyncServer): Promise<void> => {
  for (;;) {
    const waiting = await withStore('readonly', async transaction => {
      const { device, last, sync: { sent } } = await readDevice(transaction, unlocked)
      if (sent >= last) return []
      const range = IDBKeyRange.bound([device, sent + 1], [device, last])
      return requestResult(transaction.objectStore('changes').getAll(range, MOST_CHANGES) as IDBRequest<StoredChange[]>)
    })
    const next = firstOnes(waiting)
    const last = next.at(-1)
    if (!last) return
    await server.send(next)
    await withStore('readwrite', async transaction => {
      const stored = await readDevice(transaction, unlocked)
      const sync = { ...stored.sync, sent: Math.max(stored.sync.sent, last.number) }
      await requestResult(transaction.objectStore('device').put({ ...stored, sync }, 'this'))
    })
  }
}

const receiveChanges = async (unlocked: Unlocked, server: SyncServer): Promise<void> => {
  let { state } = await loadLog(unlocked)
  for (;;) {
    const { place } = (await withStore('readonly', transaction => readDevice(transaction, unlocked))).sync
    const { changes, more } = await server.list(place)
    const newest = changes.at(-1)
    if (!newest) return
    if (changes.some((change, index) => change.place <= (changes[index - 1]?.place ?? place))) throw new Error('The server sent changes out of order')

    const others = changes.filter(({ device }) => device !== unlocked.device)
    // Opened and checked before anything is stored: one that was altered, moved or left out stops it here
    const plain = await Promise.all(others.map(change => unseal(unlocked.key, labels.change(change), change)))
    const known = state.heads
    state = await replay(plain as Change[], state)
    const fresh = others.filter(({ device, number }) => number > (known.get(device)?.number ?? 0))

    await withStore('readwrite', async transaction => {
      const stored = await readDevice(transaction, unlocked)
      // The browser went back to an older copy of the data: going on would use the same numbers twice
      if (changes.some(({ device, number }) => device === stored.device && number > stored.last)) {
        throw new Error("The server has changes from this device that aren't on it any more")
      }
      const store = transaction.objectStore('changes')
      await Promise.all([
        ...fresh.map(({ device, number, iv, data }: PlacedChange) => requestResult(store.put({ device, number, iv, data }))),
        requestResult(transaction.objectStore('device').put(
          { ...stored, sync: { ...stored.sync, place: Math.max(stored.sync.place, newest.place) } }, 'this'))
      ])
    })
    if (!more) return
  }
}

/**
 * Get what other devices changed, then send what this one did. Each part that's done stays done, so after a failure the
 * next time goes on from there.
 * @param unlocked - This device, after startSync.
 * @param server - The sync server.
 */
export const syncChanges = async (unlocked: Unlocked, server: SyncServer): Promise<void> => {
  await receiveChanges(unlocked, server)
  await sendChanges(unlocked, server)
}

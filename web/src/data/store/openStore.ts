import { copyLog } from '../../../../core/src/changes/copyLog'
import { makeChange } from '../../../../core/src/changes/makeChange'
import { mergeChange } from '../../../../core/src/changes/mergeChange'
import { readTable } from '../../../../core/src/changes/readTable'
import type { Change, LogState } from '../../../../core/src/changes/types'
import { startSync } from '../sync/startSync'
import { syncChanges } from '../sync/syncChanges'
import { compact } from './compact'
import { loadLog } from './loadLog'
import { unlock } from './unlock'
import { writeChanges } from './writeChanges'
import type { StoreView, UserStore } from './types'

/** With this many changes since the last snapshot, opening takes a new one. */
const MANY_CHANGES = 500
/** Each try fails only when another tab saved in between. */
const TRIES = 5

const view = (state: LogState): StoreView => ({
  tables: () => [...state.tables.keys()],
  read: table => readTable(state, table),
  knows: (table, _id) => state.tables.get(table)?.has(_id) ?? false
})

/**
 * Unlock the user's data on this device and read it into memory. Open it once and share it.
 * @throws When it can't be read: storage is turned off, the data was altered, or a newer version of the app wrote it.
 */
export const openStore = async (): Promise<UserStore> => {
  let unlocked = await unlock()
  const log = await loadLog(unlocked)
  let state = log.state
  if (log.changes >= MANY_CHANGES) {
    // Only to open faster next time: without it (no space left, say) nothing is lost
    await compact(unlocked, log).catch(() => undefined)
  }

  const saveNow = async (edits: Parameters<UserStore['save']>[0]): Promise<void> => {
    for (let tries = 0; tries < TRIES; tries++) {
      const next = copyLog(state)
      const changes: Change[] = []
      for (const edit of typeof edits === 'function' ? edits(view(state)) : edits) {
        const change = makeChange(next, unlocked.device, edit, Date.now())
        await mergeChange(next, change)
        changes.push(change)
      }
      if (await writeChanges(unlocked, changes)) {
        state = next
        return
      }
      state = (await loadLog(unlocked)).state
    }
    throw new Error("Couldn't save: another tab keeps saving at the same time")
  }

  // One save at a time, since each change holds the hash of the one before it
  let queue: Promise<void> = Promise.resolve()
  const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const done = queue.then(task)
    queue = done.then(() => undefined, () => undefined)
    return done
  }
  return {
    tables: () => view(state).tables(),
    read: table => view(state).read(table),
    knows: (table, _id) => view(state).knows(table, _id),
    save: edits => inTurn(() => saveNow(edits)),
    sync: async (server, onNews) => {
      const before = state.heads
      await inTurn(async () => {
        unlocked = await startSync(unlocked)
        state = (await loadLog(unlocked)).state
      })
      try {
        await syncChanges(unlocked, server)
      } finally {
        // What came before a failure is stored, and another tab may have got more
        await inTurn(async () => { state = (await loadLog(unlocked)).state })
        // This device's own don't count: they're on the screen already
        const isNews = [...state.heads].some(([device, { number }]) => device !== unlocked.device && number > (before.get(device)?.number ?? 0))
        if (isNews) onNews?.()
      }
    }
  }
}

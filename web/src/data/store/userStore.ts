import { moveOldEntries } from '../entries/moveOldEntries'
import { openStore } from './openStore'
import { tellSaved } from './watchSaves'
import type { UserStore } from './types'

let opened: Promise<UserStore> | undefined

/**
 * The user's data on this device, opened once and shared by the whole page.
 * @throws When it can't be opened. The next call tries again.
 */
export const userStore = (): Promise<UserStore> => {
  if (!opened) {
    const opening = openStore().then(async store => {
      await moveOldEntries(store)
      return {
        ...store,
        save: async (edits: Parameters<UserStore['save']>[0]) => {
          await store.save(edits)
          tellSaved()
        }
      }
    })
    opening.catch(() => { if (opened === opening) opened = undefined })
    opened = opening
  }
  return opened
}

/** Let go of the opened data, so the next userStore call opens it again. */
export const forgetStore = (): void => { opened = undefined }

import { makeBackup } from '../../../../core/src/backup/makeBackup'
import { userStore } from '../store/userStore'

/** Everything the user has on this device, as the text of a backup file. */
export const exportBackup = async (): Promise<string> => {
  const store = await userStore()
  return makeBackup(Object.fromEntries(store.tables().map(table => [table, store.read(table)])), new Date())
}

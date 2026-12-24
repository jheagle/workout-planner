import { readBackup } from '../../../../core/src/backup/readBackup'
import type { Edit } from '../../../../core/src/changes/types'
import { userStore } from '../store/userStore'

/**
 * Put back what's missing from a backup. What's on this device stays as it is, so an old backup can't undo newer
 * changes. A record that was removed here comes back. They're saved as this device's own changes.
 * @param text - The backup file's text.
 * @returns How many records were added, and how many were here already.
 * @throws When it isn't a sound backup, or can't be stored: then nothing is added.
 */
export const importBackup = async (text: string): Promise<{ added: number, already: number }> => {
  const tables = Object.entries(readBackup(text))
  const total = tables.reduce((sum, [, rows]) => sum + rows.length, 0)
  let added = 0
  await (await userStore()).save(now => {
    const missing = tables.flatMap(([table, rows]): Edit[] => {
      const here = new Set(now.read(table).map(({ _id }) => _id))
      return rows.filter(({ _id }) => !here.has(_id)).map(put => ({ table, put }))
    })
    added = missing.length
    return missing
  })
  return { added, already: total - added }
}

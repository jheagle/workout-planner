import { canonicalJson } from '../../../../core/src/changes/canonicalJson'
import type { SavedEntry } from '../../../../core/src/logging/types'
import { userStore } from '../store/userStore'
import { readEntries } from './readEntries'

/**
 * Remove entries from this device once they've been copied out. One added or changed since it was copied stays: the
 * copy doesn't have it.
 * @param copied - The entries as they were when they were copied.
 * @returns How many were removed.
 */
export const removeCopiedEntries = async (copied: SavedEntry[]): Promise<number> => {
  const texts = new Set(copied.map(canonicalJson))
  let removed = 0
  await (await userStore()).save(now => {
    const same = readEntries(now).filter(entry => texts.has(canonicalJson(entry)))
    removed = same.length
    return same.map(({ _id }) => ({ table: 'workouts', remove: _id }))
  })
  return removed
}

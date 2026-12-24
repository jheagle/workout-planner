import type { SavedEntry } from '../../../../core/src/logging/types'
import { userStore } from '../store/userStore'
import { readEntries } from './readEntries'

/**
 * Every entry saved on this device, from any day.
 * @returns The entries in the order they were saved.
 */
export const listAllEntries = async (): Promise<SavedEntry[]> => readEntries(await userStore())

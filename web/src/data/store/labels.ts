import type { StoredChange, StoredSnapshot } from './types'

/** What each stored value is encrypted as (see seal). They're part of the format: changing one locks the data. */
export const labels = {
  change: ({ device, number }: Pick<StoredChange, 'device' | 'number'>): string => `change ${String(number)} of ${device}`,
  snapshot: ({ version }: Pick<StoredSnapshot, 'version'>): string => `snapshot ${String(version)}`,
  dataKey: 'data key'
}

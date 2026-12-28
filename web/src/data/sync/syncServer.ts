import type { UUID } from '../../../../core/src/records/types'
import { askServer, postToServer } from './askServer'
import { fromBase64 } from './fromBase64'
import { toBase64 } from './toBase64'
import type { PlacedChange, SyncServer } from './types'

type Entry = { place: number, device: UUID, number: number, iv: string, data: string }

/**
 * The sync server at an address (sync/README.md has its requests). Who is asking comes from the sign-in's cookie.
 * @param address - Without a slash at the end, for example `/sync`.
 */
export const syncServer = (address: string): SyncServer => ({
  send: async changes => {
    const entries = changes.map(({ device, number, iv, data }) =>
      ({ device, number, iv: toBase64(iv), data: toBase64(new Uint8Array(data)) }))
    await postToServer(`${address}/entries`, { entries })
  },
  list: async after => {
    const { entries, more } = await askServer(`${address}/entries?after=${String(after)}`) as { entries: Entry[], more: boolean }
    return {
      changes: entries.map(({ place, device, number, iv, data }): PlacedChange =>
        ({ place, device, number, iv: fromBase64(iv), data: fromBase64(data).buffer })),
      more
    }
  }
})

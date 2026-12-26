import type { UUID } from '../../../../core/src/records/types'
import type { PlacedChange, SyncServer } from './types'

type Entry = { place: number, device: UUID, number: number, iv: string, data: string }

const toBase64 = (bytes: Uint8Array): string => {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}
const toBytes = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), character => character.charCodeAt(0))

const ask = async (url: string, options: RequestInit = {}): Promise<unknown> => {
  const response = await fetch(url, { ...options, credentials: 'same-origin', cache: 'no-store' })
  const answer = await response.json().catch(() => null) as { error?: unknown } | null
  if (response.ok) return answer
  throw new Error(typeof answer?.error === 'string' ? answer.error : `The sync server answered ${String(response.status)}`)
}

/**
 * The sync server at an address (sync/README.md has its requests). Who is asking comes from the sign-in's cookie.
 * @param address - Without a slash at the end, for example `/sync`.
 */
export const syncServer = (address: string): SyncServer => ({
  send: async changes => {
    const entries = changes.map(({ device, number, iv, data }) =>
      ({ device, number, iv: toBase64(iv), data: toBase64(new Uint8Array(data)) }))
    await ask(`${address}/entries`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entries })
    })
  },
  list: async after => {
    const { entries, more } = await ask(`${address}/entries?after=${String(after)}`) as { entries: Entry[], more: boolean }
    return {
      changes: entries.map(({ place, device, number, iv, data }): PlacedChange =>
        ({ place, device, number, iv: toBytes(iv), data: toBytes(data).buffer })),
      more
    }
  }
})

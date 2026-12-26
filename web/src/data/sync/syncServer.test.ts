// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest'
import { syncServer } from './syncServer'

afterEach(() => { vi.unstubAllGlobals() })

const answer = (body: unknown, status = 200) => {
  const fetch = vi.fn<(url: string, options?: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const device = '00000000-0000-4000-8000-000000000001'
const every = Uint8Array.from({ length: 256 }, (_, index) => index)

test('sends the bytes as base64, and gets the same bytes back', async () => {
  const sending = answer({ last: 1 })
  await syncServer('/sync').send([{ device, number: 1, iv: every.slice(0, 12), data: every.slice().buffer }])
  const [url, options] = sending.mock.calls[0] ?? []
  expect([url, options?.method, options?.credentials]).toEqual(['/sync/entries', 'POST', 'same-origin'])
  const { entries } = JSON.parse(options?.body as string) as { entries: object[] }

  const listing = answer({ entries: entries.map(entry => ({ ...entry, place: 7 })), more: true })
  const { changes: [change], more } = await syncServer('/sync').list(6)
  expect(listing.mock.calls[0]?.[0]).toBe('/sync/entries?after=6')
  expect(more).toBe(true)
  expect(change).toMatchObject({ device, number: 1, place: 7, iv: every.slice(0, 12) })
  expect(new Uint8Array(change?.data ?? new ArrayBuffer())).toEqual(every)
})

test("a refusal gives the server's reason, or its status when there is none", async () => {
  answer({ error: 'Sign in first' }, 401)
  await expect(syncServer('/sync').list(0)).rejects.toThrow('Sign in first')
  answer('<h1>Bad gateway</h1>', 502)
  await expect(syncServer('/sync').list(0)).rejects.toThrow('The sync server answered 502')
})

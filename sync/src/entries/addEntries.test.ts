import { randomBytes, randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { makeEntries } from '../test/makeEntries.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { addEntries } from './addEntries.ts'
import { limits } from './limits.ts'
import { listEntries } from './listEntries.ts'

let database: TestDatabase
beforeAll(async () => { database = await testDatabase() })
afterAll(() => database.close())

const all = async (account: Parameters<typeof listEntries>[1]) => (await listEntries(database.pool, account)).entries

describe('addEntries', () => {
  test('gives each entry the next place, and stores it byte for byte', async () => {
    const account = await database.addAccount()
    const [phone, laptop] = [makeEntries(randomUUID(), 1, 2), makeEntries(randomUUID(), 1, 1)]
    expect(await addEntries(database.pool, account, phone)).toBe(2)
    expect(await addEntries(database.pool, account, laptop)).toBe(3)
    expect(await all(account)).toEqual([...phone, ...laptop].map((entry, index) => ({ ...entry, place: index + 1 })))
  })

  test('sending the same ones again keeps them once, and still adds the new ones with them', async () => {
    const account = await database.addAccount()
    const entries = makeEntries(randomUUID(), 1, 5)
    await addEntries(database.pool, account, entries.slice(0, 3))
    expect(await addEntries(database.pool, account, entries.slice(0, 3))).toBe(3)
    expect(await addEntries(database.pool, account, entries.slice(1))).toBe(5)
    expect((await all(account)).map(({ number }) => number)).toEqual([1, 2, 3, 4, 5])
  })

  test('a different entry under a stored number is refused, and so is all that came with it', async () => {
    const account = await database.addAccount()
    const device = randomUUID()
    const [stored] = makeEntries(device, 1, 1)
    if (!stored) throw new Error('no entry')
    await addEntries(database.pool, account, [stored])
    for (const changed of [{ ...stored, data: randomBytes(40) }, { ...stored, iv: randomBytes(12) }]) {
      await expect(addEntries(database.pool, account, [changed, ...makeEntries(device, 2, 2)])).rejects.toMatchObject({ status: 409 })
    }
    expect(await all(account)).toEqual([{ ...stored, place: 1 }])
  })

  test('a gap is refused', async () => {
    const account = await database.addAccount()
    const device = randomUUID()
    await expect(addEntries(database.pool, account, makeEntries(device, 2, 2))).rejects.toMatchObject({ status: 409 })
    await expect(addEntries(database.pool, account, [...makeEntries(device, 1, 1), ...makeEntries(device, 3, 3)]))
      .rejects.toThrow('Number 2 of a device is missing')
    expect(await all(account)).toEqual([])
  })

  test('the same number twice in one request is refused', async () => {
    const account = await database.addAccount()
    const device = randomUUID()
    await expect(addEntries(database.pool, account, [...makeEntries(device, 1, 1), ...makeEntries(device, 1, 1)]))
      .rejects.toMatchObject({ status: 400 })
  })

  test("two accounts can hold the same device's entries without meeting", async () => {
    const [ann, bo] = [await database.addAccount(), await database.addAccount()]
    const device = randomUUID()
    const [hers, theirs] = [makeEntries(device, 1, 2), makeEntries(device, 1, 1)]
    await addEntries(database.pool, ann, hers)
    await addEntries(database.pool, bo, theirs)
    expect((await all(ann)).map(({ data }) => data)).toEqual(hers.map(({ data }) => data))
    expect((await all(bo)).map(({ data }) => data)).toEqual(theirs.map(({ data }) => data))
  })

  test('a full account takes no more, but sending stored ones again still works', async () => {
    const account = await database.addAccount()
    const entries = makeEntries(randomUUID(), 1, 2)
    await addEntries(database.pool, account, entries.slice(0, 1))
    await database.owner.query('update accounts set bytes = $2 where id = $1', [account, limits.account - 10])
    await expect(addEntries(database.pool, account, entries)).rejects.toMatchObject({ status: 413 })
    expect(await addEntries(database.pool, account, entries.slice(0, 1))).toBe(1)
  })

  test('an account that is gone is refused', async () => {
    await expect(addEntries(database.pool, randomUUID(), makeEntries(randomUUID(), 1, 1))).rejects.toMatchObject({ status: 404 })
  })

  test('devices saving at the same time: another device that keeps asking gets every entry, once and in order', async () => {
    const account = await database.addAccount()
    const devices = Array.from({ length: 5 }, () => randomUUID())
    const counts = { open: devices.length }
    const save = async (device: typeof devices[number]): Promise<void> => {
      const entries = makeEntries(device, 1, 60)
      for (let start = 0; start < 60; start += 3) {
        const some = entries.slice(start, start + 3)
        // Twice at once, as after a lost answer
        await Promise.all([addEntries(database.pool, account, some), addEntries(database.pool, account, some)])
      }
      counts.open--
    }
    const got: Array<{ place: number, device: string, number: number }> = []
    const follow = async (): Promise<void> => {
      for (;;) {
        const finished = counts.open === 0
        const { entries, more } = await listEntries(database.pool, account, got.at(-1)?.place ?? 0, 7)
        got.push(...entries)
        if (finished && !more && !entries.length) return
      }
    }
    await Promise.all([...devices.map(save), follow()])
    expect(got.map(({ place }) => place)).toEqual(Array.from({ length: 300 }, (_, index) => index + 1))
    for (const device of devices) {
      expect(got.filter(entry => entry.device === device).map(({ number }) => number)).toEqual(Array.from({ length: 60 }, (_, index) => index + 1))
    }
  })
})

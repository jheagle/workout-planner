import { expect, test } from 'vitest'
import type { UUID } from '../records/types.ts'
import { addChange } from './addChange.ts'
import { canonicalJson } from './canonicalJson.ts'
import { emptyLog } from './emptyLog.ts'
import { hashChange } from './hashChange.ts'
import { makeChange } from './makeChange.ts'
import { readSnapshot } from './readSnapshot.ts'
import { readTable } from './readTable.ts'
import { replay } from './replay.ts'
import { takeSnapshot } from './takeSnapshot.ts'
import type { Change, Edit, LogState, Row, Snapshot } from './types.ts'

const id = (digit: string): UUID => `${digit.repeat(8)}-${digit.repeat(4)}-4${digit.repeat(3)}-8${digit.repeat(3)}-${digit.repeat(12)}` as UUID
const PHONE = id('a')
const LAPTOP = id('b')
const [SQUAT, BENCH] = [id('1'), id('2')]
const set = (_id: UUID, reps: number, more: object = {}): Row => ({ _id, date: '2026-12-24', reps, ...more }) as Row
const put = (row: Row): Edit => ({ table: 'workouts', put: row })
const remove = (_id: UUID): Edit => ({ table: 'workouts', remove: _id })

/** A device that makes changes, and can take in another's. */
const device = (name: UUID, state: LogState = emptyLog()) => {
  const made: Change[] = []
  return {
    made,
    get state () { return state },
    edit: async (edit: Edit, now: number) => {
      const change = makeChange(state, name, edit, now)
      state = await addChange(state, change)
      made.push(change)
    },
    receive: async (changes: readonly Change[]) => { state = await replay(changes, state) }
  }
}

/** Every order of a list. */
const orders = <T>(list: readonly T[]): T[][] => list.length < 2
  ? [[...list]]
  : list.flatMap((item, index) => orders([...list.slice(0, index), ...list.slice(index + 1)]).map(rest => [item, ...rest]))

test('log a set, edit it, rebuild', async () => {
  const phone = device(PHONE)
  await phone.edit(put(set(SQUAT, 8)), 1000)
  await phone.edit(put(set(BENCH, 5)), 2000)
  await phone.edit(put(set(SQUAT, 10)), 3000)
  const rebuilt = await replay(JSON.parse(JSON.stringify(phone.made)) as Change[])
  expect(readTable(rebuilt, 'workouts')).toEqual([set(SQUAT, 10), set(BENCH, 5)])
  expect(rebuilt).toEqual(phone.state)
  expect(readTable(rebuilt, 'exercises')).toEqual([])
})

test('an edit replaces the whole record: a field left out is gone', async () => {
  const phone = device(PHONE)
  await phone.edit(put(set(SQUAT, 8, { note: 'heavy' })), 1000)
  await phone.edit(put(set(SQUAT, 8)), 2000)
  expect(readTable(phone.state, 'workouts')).toEqual([set(SQUAT, 8)])
})

test('two devices end up the same, whatever order the changes arrive in, doubles too', async () => {
  const [phone, laptop] = [device(PHONE), device(LAPTOP)]
  await phone.edit(put(set(SQUAT, 8)), 1000)
  await laptop.receive(phone.made)
  // Both offline: the laptop's edit is later, and the phone also adds a set
  await phone.edit(put(set(SQUAT, 9)), 2000)
  await laptop.edit(put(set(SQUAT, 12)), 3000)
  await phone.edit(put(set(BENCH, 5)), 4000)
  const all = [...phone.made, ...laptop.made]
  for (const order of orders(all)) {
    const merged = await replay([...order, ...order])
    expect(readTable(merged, 'workouts').map(row => row)).toEqual(expect.arrayContaining([set(SQUAT, 12), set(BENCH, 5)]))
    expect(takeSnapshot(merged)).toEqual(takeSnapshot(await replay(all)))
  }
})

test('edits at the same moment have one winner on every device', async () => {
  const [phone, laptop] = [device(PHONE), device(LAPTOP)]
  await phone.edit(put(set(SQUAT, 8)), 1000)
  await laptop.edit(put(set(SQUAT, 12)), 1000)
  const [phoneChanges, laptopChanges] = [[...phone.made], [...laptop.made]]
  await phone.receive(laptopChanges)
  await laptop.receive(phoneChanges)
  expect(readTable(phone.state, 'workouts')).toEqual(readTable(laptop.state, 'workouts'))
})

test('an edit wins over the version it was made from, though the clock is behind', async () => {
  const [phone, laptop] = [device(PHONE), device(LAPTOP)]
  await phone.edit(put(set(SQUAT, 8)), 9000)
  await laptop.receive(phone.made)
  await laptop.edit(put(set(SQUAT, 10)), 50)
  expect(readTable(await replay([...phone.made, ...laptop.made]), 'workouts')).toEqual([set(SQUAT, 10)])
})

test('a removed record stays removed when an older edit arrives late, and can be put back on purpose', async () => {
  const [phone, laptop] = [device(PHONE), device(LAPTOP)]
  await phone.edit(put(set(SQUAT, 8)), 1000)
  await laptop.receive(phone.made)
  await laptop.edit(put(set(SQUAT, 9)), 2000)
  await phone.edit(remove(SQUAT), 3000)
  await phone.receive(laptop.made)
  expect(readTable(phone.state, 'workouts')).toEqual([])
  await phone.edit(put(set(SQUAT, 7)), 4000)
  expect(readTable(phone.state, 'workouts')).toEqual([set(SQUAT, 7)])
})

test('a snapshot and the changes since give the same as all the changes, removed records included', async () => {
  const [phone, laptop] = [device(PHONE), device(LAPTOP)]
  await phone.edit(put(set(SQUAT, 8)), 1000)
  await laptop.receive(phone.made)
  await laptop.edit(put(set(SQUAT, 9)), 1500)
  await phone.edit(remove(SQUAT), 2000)
  const snapshot = JSON.parse(JSON.stringify(takeSnapshot(phone.state))) as Snapshot
  await phone.edit(put(set(BENCH, 5)), 3000)
  const all = [...phone.made, ...laptop.made]
  // The laptop's older edit wasn't in the snapshot. Changes the snapshot covers may come again
  for (const changes of [all, [...laptop.made, ...phone.made.slice(2)]]) {
    expect(takeSnapshot(await replay(changes, readSnapshot(snapshot)))).toEqual(takeSnapshot(await replay(all)))
  }
  expect(readTable(await replay(all), 'workouts')).toEqual([set(BENCH, 5)])
})

test('a missing, altered or swapped change is noticed', async () => {
  const phone = device(PHONE)
  for (const reps of [1, 2, 3]) await phone.edit(put(set(SQUAT, reps)), reps * 1000)
  const [first, second, third] = phone.made as [Change, Change, Change]
  await expect(replay([first, third])).rejects.toThrow('is missing change 2')
  await expect(replay([second, third])).rejects.toThrow('is missing change 1')
  const altered = { ...second, put: set(SQUAT, 99) } as Change
  await expect(replay([first, altered, third])).rejects.toThrow('was altered')
  await expect(replay([first, { ...third, number: 2 }, { ...second, number: 3 }])).rejects.toThrow('was altered')
  // The last change has nothing after it, so an altered one shows only against a chain that already has it
  await expect(replay([{ ...third, time: 1 }], phone.state)).rejects.toThrow('two different changes numbered 3')
})

test('leaving out the newest changes shows on a device that already had them', async () => {
  const phone = device(PHONE)
  await phone.edit(put(set(SQUAT, 1)), 1000)
  await phone.edit(put(set(SQUAT, 2)), 2000)
  const older = await replay(phone.made.slice(0, 1))
  expect(older.heads.get(PHONE)?.number).toBeLessThan(phone.state.heads.get(PHONE)?.number ?? 0)
  // And taking in the shorter list doesn't undo anything
  expect(await replay(phone.made.slice(0, 1), phone.state)).toEqual(phone.state)
})

test('a newer format is refused', async () => {
  const change = { ...makeChange(emptyLog(), PHONE, put(set(SQUAT, 8)), 1000), format: 2 } as unknown as Change
  await expect(replay([change])).rejects.toThrow('Update the app')
  expect(() => readSnapshot({ ...takeSnapshot(emptyLog()), format: 2 } as unknown as Snapshot)).toThrow('Update the app')
})

test('adding a change leaves the state it started from alone', async () => {
  const phone = device(PHONE)
  await phone.edit(put(set(SQUAT, 8)), 1000)
  const before = phone.state
  const copy = takeSnapshot(before)
  await phone.edit(put(set(SQUAT, 9)), 2000)
  expect(takeSnapshot(before)).toEqual(copy)
})

test('the hash is the same whatever order the fields are in, and is fixed for this format', async () => {
  const change = makeChange(emptyLog(), PHONE, put(set(SQUAT, 8)), 1000)
  const reversed = Object.fromEntries(Object.entries(change).reverse()) as Change
  expect(await hashChange(reversed)).toBe(await hashChange(change))
  expect(canonicalJson({ b: [{ d: 1, c: null }], a: undefined })).toBe('{"b":[{"c":null,"d":1}]}')
  // Stored chains depend on it: if this changes, so must FORMAT
  expect(await hashChange(change)).toBe('c338992d1b3d646875242ef65a3eff05ea68fb69be71fe896370d3f887b951b3')
})

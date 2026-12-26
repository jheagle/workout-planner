import { expect, test } from 'vitest'
import type { UUID } from '../records/types.ts'
import { emptyLog } from './emptyLog.ts'
import { makeChange } from './makeChange.ts'
import { addChange } from './addChange.ts'
import { relog } from './relog.ts'
import { replay } from './replay.ts'
import { readSnapshot } from './readSnapshot.ts'
import { takeSnapshot } from './takeSnapshot.ts'
import type { Edit, LogState, Row } from './types.ts'

const id = (number: number): UUID => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}` as UUID
const put = (table: string, number: number, reps = 8): Edit => ({ table, put: { _id: id(number), reps } as Row })

const written = async (): Promise<LogState> => {
  let state = emptyLog()
  const edits: Edit[] = [put('workouts', 1), put('weights', 2), put('workouts', 3), put('workouts', 1, 10), { table: 'workouts', remove: id(3) }]
  for (const [index, edit] of edits.entries()) state = await addChange(state, makeChange(state, id(90 + index % 2), edit, 1000 + index))
  return state
}
/** What a log says, without which device said it. */
const said = ({ tables }: LogState) => [...tables].map(([table, records]) =>
  [table, [...records].map(([_id, { time, row }]) => ({ _id, time, row })).sort((a, b) => a._id < b._id ? -1 : 1)]).sort()

test('says the same as the log it came from, times and removed records too, in one chain from 1', async () => {
  // From a snapshot, so the first changes really are gone
  const state = readSnapshot(takeSnapshot(await written()))
  const changes = await relog(state, id(99))
  expect(changes.map(({ device, number }) => [device, number])).toEqual([1, 2, 3].map(number => [id(99), number]))
  // replay checks the chain
  expect(said(await replay(changes))).toEqual(said(state))
})

test('an empty log gives nothing', async () => {
  expect(await relog(emptyLog(), id(99))).toEqual([])
})

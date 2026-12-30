import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import type { UUID } from '../../../../core/src/records/types'
import type { DateString } from '../../../../core/src/dates/types'
import { testEntry } from '../../test/testEntry'
import { testShared } from '../../test/testShared'
import { saveEntry } from '../entries/saveEntry'
import { saveExercise } from '../exercises/saveExercise'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'
import { readQuestionData } from './readQuestionData'

vi.mock('../shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const TODAY: DateString = '2026-12-30'
const BENCH = testEntry().exercise_id
const PULL_UPS: UUID = '22222222-2222-4222-8222-222222222222'
const SQUAT: UUID = '33333333-3333-4333-8333-333333333333'
const [BARBELL, BAR]: [UUID, UUID] = ['66666666-6666-4666-8666-666666666666', '77777777-7777-4777-8777-777777777777']

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.mocked(fetchSharedData).mockResolvedValue({
    ...testShared,
    exercises: [...testShared.exercises, { _id: SQUAT, name: 'Squat' }],
    equipment: [{ _id: BAR, key: 'pull_up_bar', name: 'Pull-up bar' }, { _id: BARBELL, key: 'barbell', name: 'Barbell' }],
    exerciseEquipment: [{ exercise_id: PULL_UPS, equipment_id: BAR }, { exercise_id: BENCH, equipment_id: BARBELL }, { exercise_id: SQUAT, equipment_id: BARBELL }]
  })
})

test('someone new has every lift that adds weight to pick from, and what most exercises need comes first', async () => {
  await saveExercise('My own press')
  const { answers, exercises, lifts, equipment, needsOf, isLogged, hasWeighIn } = await readQuestionData(TODAY)
  expect(answers).toEqual({})
  expect(exercises.map(({ name }) => name)).toEqual(['Bench Press', 'Pull-ups', 'Squat'])
  expect(lifts.all.map(({ name }) => name)).toEqual(['Bench Press', 'Squat'])
  expect(lifts.most).toEqual([])
  expect(equipment).toEqual([{ key: 'barbell', name: 'Barbell' }, { key: 'pull_up_bar', name: 'Pull-up bar' }])
  expect(needsOf(SQUAT)).toEqual(['barbell'])
  expect([isLogged(BENCH), hasWeighIn]).toEqual([false, false])
})

test("the lifts logged most are first, and today's sets count", async () => {
  await saveEntry(testEntry({ date: '2026-12-21' }))
  for (const date of ['2026-12-28', TODAY] as const) await saveEntry(testEntry({ exercise_id: SQUAT, date }))
  await saveEntry(testEntry({ exercise_id: PULL_UPS, date: TODAY }))
  await (await userStore()).save([{ table: 'body_weights', put: { _id: crypto.randomUUID() } }])
  const { lifts, isLogged, hasWeighIn } = await readQuestionData(TODAY)
  expect(lifts.most.map(({ name }) => name)).toEqual(['Squat', 'Bench Press'])
  expect(lifts.most[0]?.lastSession?.date).toBe(TODAY)
  expect([isLogged(SQUAT), hasWeighIn]).toEqual([true, true])
})

import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import { PLAN_ANSWERS_ID } from '../../../../core/src/planAnswers/types'
import type { PlanAnswers } from '../../../../core/src/planAnswers/types'
import type { Row } from '../../../../core/src/changes/types'
import { testEntry } from '../../test/testEntry'
import { testShared } from '../../test/testShared'
import { exportBackup } from '../backup/exportBackup'
import { importBackup } from '../backup/importBackup'
import { saveEntry } from '../entries/saveEntry'
import { saveExercise } from '../exercises/saveExercise'
import { fetchSharedData } from '../shared/fetchSharedData'
import { forgetStore, userStore } from '../store/userStore'
import { savePreferredUnit } from '../units/savePreferredUnit'
import { readPlanAnswers } from './readPlanAnswers'
import { readPlanContext } from './readPlanContext'
import { savePlanAnswers } from './savePlanAnswers'

vi.mock('../shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const BENCH = testEntry().exercise_id
const TODAY = new Date(2026, 11, 30)
const goal: PlanAnswers['goal'] = { exerciseId: BENCH, weight: { amount: 175, unit: 'lbs' }, reps: 5, weeks: 8 }
const read = async () => readPlanAnswers(await userStore())

beforeEach(() => {
  forgetStore()
  vi.stubGlobal('indexedDB', new IDBFactory())
  window.localStorage.clear()
  savePreferredUnit('lbs')
  vi.mocked(fetchSharedData).mockResolvedValue({ ...testShared, equipment: testShared.equipment.map(one => ({ ...one, key: 'barbell' })) })
})

test('each answer is kept when another one is saved, and one can be cleared', async () => {
  expect(await read()).toEqual({})
  await savePlanAnswers({ goal, bodyweight: { amount: 80, unit: 'kg' } })
  await savePlanAnswers({ trainingDays: [1, 4], bodyweight: undefined })
  expect(await read()).toEqual({ goal, trainingDays: [1, 4] })
  expect((await userStore()).read('plan_answers')).toHaveLength(1)
})

test("an answer that can't be right isn't saved, and one that's stored isn't used", async () => {
  await expect(savePlanAnswers({ trainingDays: [9] })).rejects.toThrow()
  expect(await read()).toEqual({})
  await (await userStore()).save([{ table: 'plan_answers', put: { _id: PLAN_ANSWERS_ID, trainingDays: [9] } as Row }])
  expect(await read()).toEqual({})
})

test('they come back from a backup', async () => {
  await savePlanAnswers({ goal, trainingDays: [1, 4] })
  const backup = await exportBackup()
  forgetStore()
  vi.stubGlobal('indexedDB', new IDBFactory())
  expect(await importBackup(backup)).toEqual({ added: 1, already: 0 })
  expect(await read()).toEqual({ goal, trainingDays: [1, 4] })
})

test('with the answers there is what a plan is built from, without their own exercises', async () => {
  await savePlanAnswers({ goal, trainingDays: [1, 4], sessionMinutes: 60 })
  expect(await readPlanContext(TODAY)).toBeNull()
  await savePlanAnswers({ equipment: { barbell: { unit: 'lbs', min: 45, step: 5 } } })
  await saveExercise('Knee rehab press')
  await saveEntry(testEntry({ date: '2026-12-21', reps: 5, weight: { amount: 165, unit: 'lbs' } }))
  const context = await readPlanContext(TODAY)
  expect(context).toMatchObject({ goal: { name: 'Bench Press', estimatedMax: { amount: 192.5, unit: 'lbs' } }, profile: { daysPerWeek: 2 } })
  expect(context?.schedule).toHaveLength(8)
  expect(context?.exercises.map(({ name }) => name)).toEqual(['Bench Press', 'Pull-ups'])
})

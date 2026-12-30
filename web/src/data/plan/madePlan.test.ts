import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Row } from '../../../../core/src/changes/types'
import { MADE_PLAN_ID } from '../../../../core/src/madePlan/types'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import { testEntry } from '../../test/testEntry'
import { exportBackup } from '../backup/exportBackup'
import { importBackup } from '../backup/importBackup'
import { saveEntry } from '../entries/saveEntry'
import { forgetStore, userStore } from '../store/userStore'
import { savePreferredUnit } from '../units/savePreferredUnit'
import { readMadePlan } from './readMadePlan'
import { readPlanFingerprint } from './readPlanFingerprint'
import { saveMadePlan } from './saveMadePlan'
import { savePlanAnswers } from './savePlanAnswers'

const BENCH = testEntry().exercise_id
const read = async () => readMadePlan(await userStore())
const madePlan = (summary: string): MadePlan => ({
  plan: {
    summary,
    weeks: [{ week: 1, days: [{ dayOfWeek: 4, exercises: [{ exerciseId: BENCH, equipmentId: 'barbell', sets: 3, reps: 5, weight: { amount: 135, unit: 'lbs' } }] }] }]
  },
  goal: { exerciseId: BENCH, weight: { amount: 155, unit: 'lbs' }, reps: 5, weeks: 4 },
  schedule: [{ week: 1, startDate: '2026-12-31', kind: 'build' }],
  made: '2026-12-30',
  madeFrom: 'abc',
  isExample: true
})

beforeEach(() => {
  forgetStore()
  vi.stubGlobal('indexedDB', new IDBFactory())
  window.localStorage.clear()
  savePreferredUnit('lbs')
})

test('a made plan is still there after the app was closed, and a new one takes its place', async () => {
  expect(await read()).toBeNull()
  await saveMadePlan(madePlan('First'))
  forgetStore()
  expect(await read()).toEqual(madePlan('First'))
  await saveMadePlan(madePlan('Second'))
  expect((await read())?.plan.summary).toBe('Second')
  expect((await userStore()).read('made_plans')).toHaveLength(1)
})

test("one that can't be right isn't saved, and one that's stored isn't used", async () => {
  await expect(saveMadePlan({ ...madePlan(''), schedule: [] })).rejects.toThrow()
  expect(await read()).toBeNull()
  await (await userStore()).save([{ table: 'made_plans', put: { _id: MADE_PLAN_ID, plan: 'none' } as Row }])
  expect(await read()).toBeNull()
})

test('it comes back from a backup', async () => {
  await saveMadePlan(madePlan('Kept'))
  const backup = await exportBackup()
  forgetStore()
  vi.stubGlobal('indexedDB', new IDBFactory())
  expect(await importBackup(backup)).toEqual({ added: 1, already: 0 })
  expect(await read()).toEqual(madePlan('Kept'))
})

test('what a plan is made from stays the same until an answer or the log changes', async () => {
  await savePlanAnswers({ trainingDays: [1, 4], sessionMinutes: 60 })
  const first = await readPlanFingerprint()
  await saveMadePlan(madePlan('Made'))
  forgetStore()
  expect(await readPlanFingerprint()).toBe(first)
  expect(await readPlanFingerprint('2027-01-04')).not.toBe(first)

  await savePlanAnswers({ sessionMinutes: 45 })
  const second = await readPlanFingerprint()
  expect(second).not.toBe(first)
  await savePlanAnswers({ sessionMinutes: 60 })
  expect(await readPlanFingerprint()).toBe(first)
  await saveEntry(testEntry())
  expect(await readPlanFingerprint()).not.toBe(first)
})

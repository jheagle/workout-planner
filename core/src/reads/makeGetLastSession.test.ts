// @vitest-environment node
import { query, quote } from 'json-fs-query'
import { setUp } from 'test-filesystem'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createTestDatabase, exercise } from '../test/testDatabase.ts'
import { makeGetLastSession } from './makeGetLastSession.ts'

const databasePath = 'last-session-test-database/'
setUp.setDefaults(databasePath)

let benchPress = ''
beforeEach(() => setUp.beforeEach()
  .then(() => createTestDatabase(databasePath))
  .then(inserted => {
    benchPress = exercise('Bench Press')(inserted)
  }))
afterEach(setUp.afterEach)

describe('getLastSession', () => {
  const getLastSession = makeGetLastSession({ query, quote })

  test('finds the most recent workout for an exercise', async () => {
    const session = await getLastSession(benchPress)
    expect(session?.date).toBe('2024-06-05')
    expect([session?.weight, session?.unit]).toEqual(['120', 'lbs'])
  })

  test('returns null for an exercise never logged', async () => {
    expect(await getLastSession('no-such-exercise')).toBeNull()
  })
})

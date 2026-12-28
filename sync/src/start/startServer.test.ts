import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { addServerRole } from '../database/addServerRole.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { checkRole } from './checkRole.ts'

let database: TestDatabase
const role = `sync_role_${randomUUID().replaceAll('-', '')}`

beforeAll(async () => { database = await testDatabase() })
afterAll(async () => {
  await database.owner.query(`drop role if exists ${role}`)
  await database.close()
})

/** Signed in to the test database with this password. */
const signIn = (password: string): Pool => {
  const url = new URL(String(database.owner.options.connectionString))
  ;[url.username, url.password] = [role, password]
  return new Pool({ connectionString: url.href })
}

test('the server gets a role of its own that the rules hold for, and its password can change', async () => {
  await addServerRole(database.owner, role, "it's a \\ secret")
  await addServerRole(database.owner, role, 'another')
  const server = signIn('another')
  await expect(checkRole(server)).resolves.toBeUndefined()
  await database.addAccount()
  // It isn't told whose account it asks for
  expect((await server.query('select * from accounts')).rows).toEqual([])
  await expect(server.query('delete from entries')).rejects.toThrow('permission denied')
  await server.end()
})

test('the server does not start as the owner of the database', async () => {
  await expect(checkRole(database.owner)).rejects.toThrow('not as its owner')
})

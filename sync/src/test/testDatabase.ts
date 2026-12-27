import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { applySchema } from '../database/applySchema.ts'

/** A Postgres that is only for tests (`npm run db`), signed in as its owner. */
const server = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:test@127.0.0.1:54329/postgres'

export type TestDatabase = {
  owner: Pool,
  /** Signed in as the server would be: a member of sync_app and nothing more. */
  pool: Pool,
  addAccount: () => Promise<UUID>,
  close: () => Promise<void>
}

/** A new, empty database with the tables in it. */
export const testDatabase = async (): Promise<TestDatabase> => {
  const name = `sync_test_${randomUUID().replaceAll('-', '')}`
  const at = (user: string | null): string => {
    const url = new URL(server)
    url.pathname = name
    if (user) [url.username, url.password] = [user, 'test']
    return url.href
  }
  const main = new Pool({ connectionString: server })
  await main.query(`create database ${name}`)
  const owner = new Pool({ connectionString: at(null) })
  await applySchema(owner)
  await owner.query(`create role ${name} login password 'test' in role sync_app`)
  const pool = new Pool({ connectionString: at(name), max: 8 })
  return {
    owner,
    pool,
    addAccount: async () => {
      const id = randomUUID()
      await owner.query('insert into accounts (id, email) values ($1, $2)', [id, `${id}@example.com`])
      return id
    },
    close: async () => {
      await Promise.all([pool.end(), owner.end()])
      await main.query(`drop database ${name}`)
      await main.query(`drop role ${name}`)
      await main.end()
    }
  }
}

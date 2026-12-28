import type { Pool } from 'pg'

/**
 * Let the server sign in to the database, as a member of sync_app and nothing more. Safe to run again, which also
 * changes the password.
 * @param owner - A connection as the database's owner, after applySchema.
 * @param name - The role.
 * @param password - Its password.
 */
export const addServerRole = async (owner: Pool, name: string, password: string): Promise<void> => {
  const client = await owner.connect()
  try {
    const role = client.escapeIdentifier(name)
    const { rowCount } = await client.query('select from pg_roles where rolname = $1', [name])
    if (!rowCount) await client.query(`create role ${role}`)
    await client.query(`alter role ${role} login nosuperuser nobypassrls nocreatedb nocreaterole password ${client.escapeLiteral(password)}`)
    await client.query(`grant sync_app to ${role}`)
  } finally {
    client.release()
  }
}

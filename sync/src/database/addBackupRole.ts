import type { Pool } from 'pg'

/**
 * Let backups sign in to the database: they can read all of it, and change nothing. Safe to run again, which also changes
 * the password.
 * @param owner - A connection as the database's owner.
 * @param name - The role.
 * @param password - Its password.
 */
export const addBackupRole = async (owner: Pool, name: string, password: string): Promise<void> => {
  const client = await owner.connect()
  try {
    const role = client.escapeIdentifier(name)
    const { rowCount } = await client.query('select from pg_roles where rolname = $1', [name])
    if (!rowCount) await client.query(`create role ${role}`)
    // Without bypassrls it would find no rows: each is only for its own account
    await client.query(`alter role ${role} login nosuperuser bypassrls nocreatedb nocreaterole password ${client.escapeLiteral(password)}`)
    await client.query(`grant pg_read_all_data to ${role}`)
  } finally {
    client.release()
  }
}

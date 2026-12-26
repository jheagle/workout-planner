import { readFile } from 'node:fs/promises'
import type { Pool } from 'pg'

/**
 * Create the tables that aren't there yet. Safe to run again.
 * @param owner - A connection as the database's owner, not the one the server uses.
 */
export const applySchema = async (owner: Pool): Promise<void> => {
  await owner.query(await readFile(new URL('schema.sql', import.meta.url), 'utf8'))
}

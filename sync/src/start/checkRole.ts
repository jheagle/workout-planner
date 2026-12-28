import type { Pool } from 'pg'

/**
 * Stop when the server is signed in to the database as someone the rules in schema.sql don't hold for: then accounts
 * would only be kept apart by the queries.
 * @param pool - The server's own connections.
 */
export const checkRole = async (pool: Pool): Promise<void> => {
  const { rows: [role] } = await pool.query<{ is_member: boolean, is_above: boolean }>(
    `select pg_has_role(current_user, 'sync_app', 'member') as is_member,
       (select rolsuper or rolbypassrls from pg_roles where rolname = current_user)
         or exists (select from pg_tables where schemaname = 'public' and pg_has_role(current_user, tableowner, 'member')) as is_above`)
  if (!role?.is_member || role.is_above) throw new Error('The server has to sign in to the database as a member of sync_app, not as its owner')
}

// Runs once before the server starts, signed in as the database's owner (PGUSER and so on): npm run setup
import { Pool } from 'pg'
import { addServerRole } from './addServerRole.ts'
import { applySchema } from './applySchema.ts'

const password = process.env.SERVER_PASSWORD
if (!password) throw new Error('Set SERVER_PASSWORD first (sync/README.md)')
const owner = new Pool()
try {
  await applySchema(owner)
  await addServerRole(owner, 'sync_server', password)
  console.log('The database is ready')
} finally {
  await owner.end()
}

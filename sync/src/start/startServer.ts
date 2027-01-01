import { Pool } from 'pg'
import { createSyncServer } from '../http/createSyncServer.ts'
import { mailToFolder } from '../mail/mailToFolder.ts'
import { onlyTo } from '../mail/onlyTo.ts'
import { claudeModels } from '../planner/claudeModels.ts'
import { createPlanner } from '../planner/createPlanner.ts'
import { checkRole } from './checkRole.ts'
import { clearEveryHour } from './clearEveryHour.ts'
import type { Settings } from './readSettings.ts'

/**
 * Start the sync server, behind our own proxy. The database's address and password come from the environment (PGHOST and
 * so on), which pg reads itself.
 * @param settings - From readSettings.
 * @returns Stops it, after the requests it's answering.
 */
export const startServer = async ({ app, port, mailFolder, testers, planKey }: Settings): Promise<() => Promise<void>> => {
  const pool = new Pool({ connectionTimeoutMillis: 10_000 })
  // Without this, a database that restarts takes the server down with it. The next request connects again
  pool.on('error', error => { console.error(`Lost a database connection: ${'code' in error ? String(error.code) : 'unknown'}`) })
  await checkRole(pool)
  const planner = planKey ? createPlanner(pool, claudeModels(planKey), code => { console.error(`Plan failed: ${code}`) }) : null
  const server = createSyncServer({
    pool, app, sendMail: onlyTo(testers, mailToFolder(mailFolder)), isBehindProxy: true, ...planner && { planner }
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, resolve)
  })
  const stopClearing = clearEveryHour(pool)
  return async () => {
    stopClearing()
    planner?.stop()
    await new Promise(resolve => { server.close(resolve) })
    await pool.end()
  }
}

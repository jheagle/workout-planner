// What the container runs: npm start
import { readSettings } from './readSettings.ts'
import { startServer } from './startServer.ts'

const settings = readSettings(process.env)
const stop = await startServer(settings)
console.log(`Sync server for ${settings.app} on port ${String(settings.port)}, plans ${settings.planKey ? 'on' : 'off'}`)
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => { void stop() })

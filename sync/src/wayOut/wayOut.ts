// What the way-out container runs (compose.yaml)
import { createWayOut } from './createWayOut.ts'

const server = createWayOut('api.anthropic.com:443').listen(3128)
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => { server.close(); server.closeAllConnections(); process.exit() })

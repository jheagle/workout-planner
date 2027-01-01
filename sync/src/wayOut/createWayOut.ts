import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { connect } from 'node:net'

/**
 * A proxy that only connects to one address. The server has no other way to the internet, so someone who got into it couldn't send
 * anything elsewhere. What goes through stays encrypted: this never sees it, or the key. Not listening yet.
 * @param allowed - The address, with its port: api.anthropic.com:443.
 */
export const createWayOut = (allowed: string): Server => {
  const [host, port] = [allowed.slice(0, allowed.lastIndexOf(':')), Number(allowed.slice(allowed.lastIndexOf(':') + 1))]
  const server = createServer((_, response) => { response.writeHead(405, { connection: 'close' }).end() })
  server.on('connect', (request, inside, head) => {
    if (request.url !== allowed) {
      inside.on('error', () => { inside.destroy() })
      inside.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    let isOpen = false
    const outside = connect(port, host, () => {
      isOpen = true
      inside.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      outside.write(head)
      outside.pipe(inside)
      inside.pipe(outside)
    })
    // When one side is gone, so is the other
    outside.on('error', () => {
      if (isOpen) inside.destroy()
      else inside.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n')
    })
    inside.on('error', () => { outside.destroy() })
    outside.on('close', () => { if (isOpen) inside.destroy() })
    inside.on('close', () => { outside.destroy() })
  })
  return server
}

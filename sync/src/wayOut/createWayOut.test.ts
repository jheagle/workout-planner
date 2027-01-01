import { request } from 'node:http'
import type { Server } from 'node:http'
import { connect, createServer } from 'node:net'
import type { AddressInfo, Server as NetServer, Socket } from 'node:net'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { createWayOut } from './createWayOut.ts'

let outside: NetServer
let wayOut: Server
let allowed: string
let opened: number

const listen = async (server: NetServer): Promise<number> => {
  await new Promise<void>(resolve => { server.listen(0, '127.0.0.1', resolve) })
  return (server.address() as AddressInfo).port
}

beforeEach(async () => {
  opened = 0
  // Says back what it hears
  outside = createServer(socket => { opened++; socket.on('error', () => undefined).pipe(socket) })
  allowed = `127.0.0.1:${String(await listen(outside))}`
  wayOut = createWayOut(allowed)
  await listen(wayOut)
})
afterEach(() => { wayOut.close(); wayOut.closeAllConnections(); outside.close() })

const open = (address: string): Promise<{ status: number | undefined, socket: Socket }> => new Promise((resolve, reject) => {
  const { port } = wayOut.address() as AddressInfo
  const asking = request({ host: '127.0.0.1', port, method: 'CONNECT', path: address })
  asking.on('connect', (response, socket) => { resolve({ status: response.statusCode, socket }) })
  asking.on('error', reject)
  asking.end()
})

test('connects to the one address, both ways', async () => {
  const { status, socket } = await open(allowed)
  expect(status).toBe(200)
  const heard = new Promise<string>(resolve => { socket.once('data', (data: Buffer) => { resolve(data.toString()) }) })
  socket.write('hello')
  expect(await heard).toBe('hello')
  socket.destroy()
})

test('and to no other', async () => {
  for (const address of ['example.com:443', allowed.replace('127.0.0.1', 'localhost'), `${allowed}0`, '']) {
    const { status, socket } = await open(address)
    expect(status).toBe(403)
    socket.destroy()
  }
  expect(opened).toBe(0)
})

test('passes on nothing that is not encrypted', async () => {
  const { port } = wayOut.address() as AddressInfo
  const status = await new Promise(resolve => {
    request({ host: '127.0.0.1', port, path: `http://${allowed}/` }, response => { resolve(response.statusCode); response.resume() }).end()
  })
  expect(status).toBe(405)
  expect(opened).toBe(0)
})

test('says so when the address is away', async () => {
  await new Promise(resolve => { outside.close(resolve) })
  const { status, socket } = await open(allowed)
  expect(status).toBe(502)
  socket.destroy()
})

test('someone who leaves halfway does not stop it', async () => {
  const { port } = wayOut.address() as AddressInfo
  const socket = connect(port, '127.0.0.1')
  socket.write(`CONNECT ${allowed} HTTP/1.1\r\nHost: ${allowed}\r\n\r\n`)
  await new Promise(resolve => { socket.once('data', resolve) })
  socket.resetAndDestroy()
  const { status, socket: next } = await open(allowed)
  expect(status).toBe(200)
  next.destroy()
})

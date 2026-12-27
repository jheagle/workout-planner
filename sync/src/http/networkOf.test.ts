import type { IncomingMessage } from 'node:http'
import { expect, test } from 'vitest'
import { networkOf } from './networkOf.ts'

const from = (remoteAddress: string, forwarded?: string) => ({
  headers: forwarded === undefined ? {} : { 'x-forwarded-for': forwarded }, socket: { remoteAddress }
}) as unknown as IncomingMessage

test.each([
  ['203.0.113.7', '203.0.113.7'], ['::ffff:203.0.113.7', '203.0.113.7'],
  ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'], ['2001:0DB8:1:2::9', '2001:db8:1:2'], ['2001:db8::1', '2001:db8:0:0'], ['::1', '0:0:0:0']
])('%s is in %s', (address, network) => { expect(networkOf(from(address), false)).toBe(network) })

test("a proxy's header counts only behind one, and only the address the proxy added", () => {
  const request = from('127.0.0.1', '198.51.100.1, 203.0.113.7')
  expect(networkOf(request, false)).toBe('127.0.0.1')
  expect(networkOf(request, true)).toBe('203.0.113.7')
})

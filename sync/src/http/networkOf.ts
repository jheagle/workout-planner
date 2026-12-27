import type { IncomingMessage } from 'node:http'
import { isIPv6 } from 'node:net'

/**
 * Which network a request comes from, to count its tries: the address, or for IPv6 its first half, since one home gets
 * that many addresses.
 * @param request - The request.
 * @param isBehindProxy - Whether our own proxy is in front and adds the address it saw. Only then can that header be
 * believed, and only its last address: the ones before it come from the request itself.
 */
export const networkOf = (request: Pick<IncomingMessage, 'headers' | 'socket'>, isBehindProxy: boolean): string => {
  const forwarded = isBehindProxy ? [request.headers['x-forwarded-for']].flat().at(-1)?.split(',').at(-1)?.trim() : undefined
  const address = (forwarded ?? request.socket.remoteAddress ?? '').replace(/^::ffff:(?=\d+\.)/i, '')
  if (!isIPv6(address)) return address
  const [start = '', end] = address.toLowerCase().split('::')
  const groups = start ? start.split(':') : []
  // "::" stands for as many zeros as are missing
  const after = end ? end.split(':') : []
  if (end !== undefined) groups.push(...Array<string>(8 - groups.length - after.length).fill('0'), ...after)
  return groups.slice(0, 4).map(group => group.replace(/^0+(?=.)/, '')).join(':')
}

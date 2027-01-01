import { createServer } from 'node:http'
import type { IncomingHttpHeaders, Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import Anthropic from '@anthropic-ai/sdk'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { claudePlanModel } from './claudePlanModel.ts'

/** What the made-up API was sent, and how it answers. */
let sent: Array<{ headers: IncomingHttpHeaders, body: Record<string, unknown> }>
let answer: (response: ServerResponse) => void
let server: Server
let client: Anthropic

const write = (response: ServerResponse, events: Array<{ type: string }>): void => {
  response.writeHead(200, { 'content-type': 'text/event-stream' })
  for (const event of events) response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
}
const started = {
  type: 'message_start',
  message: {
    id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [], stop_reason: null, stop_sequence: null,
    usage: { input_tokens: 100, output_tokens: 1 }
  }
}
const reply = (text: string, stopReason = 'end_turn') => [
  started,
  { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'abc' } },
  { type: 'content_block_stop', index: 0 },
  { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } },
  { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text } },
  { type: 'content_block_stop', index: 1 },
  { type: 'message_delta', delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 50 } },
  { type: 'message_stop' }
]

beforeEach(async () => {
  sent = []
  answer = response => { write(response, reply('{"weeks":[]}')); response.end() }
  server = createServer((request, response) => {
    let text = ''
    request.on('data', (part: Buffer) => { text += part.toString() })
    request.on('end', () => {
      sent.push({ headers: request.headers, body: JSON.parse(text) as Record<string, unknown> })
      answer(response)
    })
  })
  await new Promise<void>(resolve => { server.listen(0, '127.0.0.1', resolve) })
  client = new Anthropic({ apiKey: 'key', baseURL: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`, maxRetries: 0, logLevel: 'off' })
})
afterEach(() => { server.close(); server.closeAllConnections() })

const ask = (canFallBack = false, signal = new AbortController().signal) =>
  claudePlanModel(client, { model: 'claude-haiku-5-5', effort: 'high', canFallBack, maxTokens: 1000 })
    .propose({ system: 'rules', messages: [{ role: 'user', content: 'go' }], schema: { type: 'object' }, signal })

test('asks for a plan by the schema, and gives the reply as it came', async () => {
  expect(await ask()).toMatchObject({
    plan: { weeks: [] },
    content: [{ type: 'thinking', signature: 'abc' }, { type: 'text', text: '{"weeks":[]}' }],
    usage: { input_tokens: 100, output_tokens: 50 },
    model: 'claude-haiku-5-5'
  })
  expect(sent[0]?.body).toEqual({
    model: 'claude-haiku-5-5', max_tokens: 1000, stream: true, system: 'rules', messages: [{ role: 'user', content: 'go' }],
    output_config: { effort: 'high', format: { type: 'json_schema', schema: { type: 'object' } } }
  })
  expect(sent[0]?.headers['anthropic-beta'] ?? '').not.toContain('fallback')
})

test('only a model that has one asks for the fallback', async () => {
  await ask(true)
  expect(sent[0]?.body.fallbacks).toBe('default')
  expect(sent[0]?.headers['anthropic-beta']).toContain('server-side-fallback-2026-07-01')
})

test.each([['refusal', 'refusal'], ['max_tokens', 'max_tokens']])('%s says what it cost', async (stopReason, reason) => {
  answer = response => { write(response, reply('', stopReason)); response.end() }
  await expect(ask()).rejects.toMatchObject({ name: 'PlanModelError', reason, usage: { input_tokens: 100, output_tokens: 50 }, model: 'claude-haiku-5-5' })
})

test('a request the API refused cost nothing, and its words are left out', async () => {
  answer = response => {
    response.writeHead(400, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'secret' } }))
  }
  await expect(ask()).rejects.toMatchObject({ reason: 'request', message: 'the request failed', usage: {} })
})

test('a request that never got there cost nothing', async () => {
  server.close()
  server.closeAllConnections()
  await expect(ask()).rejects.toMatchObject({ reason: 'request', usage: {} })
})

test('nobody knows the cost of one that broke off', async () => {
  answer = response => { write(response, [started]); setTimeout(() => { response.destroy() }, 20) }
  await expect(ask()).rejects.toMatchObject({ reason: 'request', usage: null })
  answer = response => { write(response, [started, { type: 'error', error: { type: 'overloaded_error', message: 'busy' } } as { type: string }]); response.end() }
  await expect(ask()).rejects.toMatchObject({ reason: 'request', usage: null })
})

test('nor of one that was stopped', async () => {
  const stopping = new AbortController()
  answer = response => { write(response, [started]); setTimeout(() => { stopping.abort() }, 20) }
  await expect(ask(false, stopping.signal)).rejects.toMatchObject({ reason: 'request', usage: null })
})

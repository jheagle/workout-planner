import { mkdtemp, readdir, readFile, rm, stat, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import type { Mail } from '../signIn/types.ts'
import { mailToFolder } from './mailToFolder.ts'
import { onlyTo } from './onlyTo.ts'

let folder: string
beforeEach(async () => { folder = await mkdtemp(join(tmpdir(), 'sync-mail-')) })
afterEach(async () => { await rm(folder, { recursive: true }) })

const mail = (to: string): Mail => ({ to, subject: 'Sign in', text: 'The code', html: '<p>The code</p>' })

test('an email becomes a file only its owner can read', async () => {
  await mailToFolder(folder)(mail('ann@example.com'))
  const [name = ''] = await readdir(folder)
  expect(await readFile(join(folder, name), 'utf8')).toBe('To: ann@example.com\nSubject: Sign in\n\nThe code\n')
  expect((await stat(join(folder, name))).mode & 0o777).toBe(0o600)
})

test('a new email removes the ones older than an hour', async () => {
  const send = mailToFolder(folder)
  await send(mail('old@example.com'))
  const [old = ''] = await readdir(folder)
  await utimes(join(folder, old), new Date(), new Date(Date.now() - 61 * 60_000))
  await send(mail('ann@example.com'))
  await send(mail('bob@example.com'))
  const left = await readdir(folder)
  expect(left).toHaveLength(2)
  expect(left).not.toContain(old)
})

test('only the listed addresses get an email', async () => {
  const sent: string[] = []
  const send = onlyTo(new Set(['ann@example.com']), ({ to }) => { sent.push(to); return Promise.resolve() })
  await send(mail('eve@example.com'))
  await send(mail('ann@example.com'))
  expect(sent).toEqual(['ann@example.com'])
})

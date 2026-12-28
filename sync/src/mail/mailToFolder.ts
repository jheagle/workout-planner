import { randomUUID } from 'node:crypto'
import { readdir, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SendMail } from '../signIn/types.ts'

const HOUR = 60 * 60_000

/**
 * Write emails to a folder instead of sending them, for a test server without an email service. Only the server's own user
 * can read them. Each new one removes those older than an hour: their codes stopped working long before.
 * @param folder - An existing folder with nothing else in it.
 * @param now - The clock, in milliseconds.
 */
export const mailToFolder = (folder: string, now: () => number = Date.now): SendMail => async ({ to, subject, text }) => {
  for (const name of await readdir(folder)) {
    const file = join(folder, name)
    // Another email can have removed it meanwhile
    const written = await stat(file).catch(() => null)
    if (name.endsWith('.txt') && written && written.mtimeMs < now() - HOUR) await rm(file, { force: true })
  }
  const name = `${new Date(now()).toISOString().replaceAll(':', '-')}-${randomUUID()}.txt`
  await writeFile(join(folder, name), `To: ${to}\nSubject: ${subject}\n\n${text}\n`, { mode: 0o600, flag: 'wx' })
}

import { readEmail } from '../signIn/readEmail.ts'

export type Settings = {
  /** Where the app is, for the link in a sign-in email. */
  app: string,
  port: number,
  /** Where the emails are written. */
  mailFolder: string,
  /** The only addresses that get one. */
  testers: ReadonlySet<string>,
  /** The key for the models that write plans. Without one, there are no plans. */
  planKey: string | null
}

const readApp = (text: string): string => {
  const app = URL.parse(text)
  // Browsers only keep the sign-in over HTTPS, or on the computer itself
  if (!app || (app.protocol !== 'https:' && app.hostname !== 'localhost')) throw new Error('APP_ADDRESS has to start with https://')
  return app.origin
}

/**
 * The server's settings, from its environment (README.md). Something missing or wrong stops the start, so it never runs
 * open to everyone by mistake.
 * @param environment - process.env.
 */
export const readSettings = (environment: Readonly<Record<string, string | undefined>>): Settings => {
  const read = (name: string): string => {
    const value = environment[name]?.trim()
    if (!value) throw new Error(`Set ${name} first (sync/README.md)`)
    return value
  }
  const port = Number(environment.PORT ?? 3200)
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT has to be a port number')
  const testers = read('TESTERS').split(',').filter(address => address.trim()).map(email => readEmail({ email }))
  if (!testers.length) throw new Error('TESTERS needs at least one email address')
  return { app: readApp(read('APP_ADDRESS')), port, mailFolder: read('MAIL_FOLDER'), testers: new Set(testers), planKey: environment.ANTHROPIC_API_KEY?.trim() || null }
}

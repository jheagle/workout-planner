import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import { askForCode, readAccount, signIn, signOut } from '../data/account/account'
import { readWaitingCode, saveWaitingCode } from '../data/account/waitingCode'
import { ServerRefusal } from '../data/sync/askServer'
import type { TextKey } from '../text/catalog'
import { t } from '../text/t'
import CodeForm from './CodeForm'
import EmailForm from './EmailForm'
import { forgetSignInLink } from './useSignInLink'

/** What to say for each way the server says no. */
const REFUSALS: Partial<Record<number, TextKey>> = { 400: 'account.wrongEmail', 401: 'account.wrongCode', 429: 'account.tooMany' }

/**
 * Signing in and out. Only for a build with a server (serverAddress).
 * @param props.linkToken - From the sign-in link the app was opened with. It's only used after a tap: programs that check
 *   links in emails open them too.
 */
export default function Account({ linkToken }: { linkToken: string | undefined }): ReactNode {
  const id = useId()
  // null: nobody. undefined: not known yet
  const [email, setEmail] = useState<string | null>()
  const [waiting, setWaiting] = useState(readWaitingCode)
  const [typedEmail, setTypedEmail] = useState(waiting?.email ?? '')
  const [problem, setProblem] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    let isMounted = true
    readAccount().then(
      found => { if (isMounted) { setProblem(''); setEmail(found) } },
      () => { if (isMounted) setProblem(t('account.unreachable')) })
    return () => { isMounted = false }
  }, [tries])

  /** Ask the server something, once at a time, and say what went wrong if it did. */
  const ask = async (question: () => Promise<void>): Promise<void> => {
    if (isBusy) return
    setIsBusy(true)
    setProblem('')
    try {
      await question()
    } catch (error) {
      const refusal = error instanceof ServerRefusal ? REFUSALS[error.status] : undefined
      setProblem(t(refusal ?? 'account.unreachable'))
    } finally {
      setIsBusy(false)
    }
  }
  const wait = (code: typeof waiting): void => {
    saveWaitingCode(code)
    setWaiting(code)
  }
  const signedIn = (who: string): void => {
    wait(undefined)
    forgetSignInLink()
    setEmail(who)
  }

  const content = (): ReactNode => {
    if (linkToken) {
      return <>
        <p>{t(email ? 'account.linkOther' : 'account.link', { email: email ?? '' })}</p>
        <button type="button" className="button-main" aria-disabled={isBusy} onClick={() => {
          void ask(async () => { signedIn(await signIn({ token: linkToken })) })
        }}>{t('account.signIn')}</button>
        <p className="text-sm text-muted">{t('account.linkHint')}</p>
        <button type="button" className="button-quiet" onClick={() => { setProblem(''); forgetSignInLink() }}>{t('account.linkSkip')}</button>
      </>
    }
    if (email === undefined) {
      return problem
        ? <button type="button" className="button-tint" onClick={() => { setProblem(''); setTries(count => count + 1) }}>{t('account.tryAgain')}</button>
        : <p>{t('account.loading')}</p>
    }
    if (email) {
      return <>
        <p>{t('account.signedIn', { email })}</p>
        <p className="text-sm text-muted">{t('account.notSynced')}</p>
        <button type="button" className="button-tint" aria-disabled={isBusy} onClick={() => {
          void ask(async () => { await signOut(); setEmail(null) })
        }}>{t('account.signOut')}</button>
      </>
    }
    if (waiting) {
      return <CodeForm
        email={waiting.email}
        isBusy={isBusy}
        onCode={code => { void ask(async () => { signedIn(await signIn({ request: waiting.request, code })) }) }}
        onAgain={() => { setProblem(''); wait(undefined) }}
      />
    }
    return <EmailForm email={typedEmail} isBusy={isBusy} onChange={setTypedEmail} onSend={() => {
      void ask(async () => { wait({ email: typedEmail.trim(), request: await askForCode(typedEmail) }) })
    }} />
  }

  return <section aria-labelledby={`${id}-title`} className="card grid gap-3">
    <h2 id={`${id}-title`} className="text-lg font-semibold">{t('account.title')}</h2>
    {content()}
    <p role="alert" className="font-semibold">{problem}</p>
  </section>
}

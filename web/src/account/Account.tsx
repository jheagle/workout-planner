import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import { askForCode, deleteAccount, readAccount, signIn } from '../data/account/account'
import { readWaitingCode, saveWaitingCode } from '../data/account/waitingCode'
import { serverAddress } from '../data/account/serverAddress'
import { leaveAccount } from '../data/key/leaveAccount'
import { keyServer } from '../data/key/keyServer'
import { passphraseServer } from '../data/key/passphraseServer'
import { canUsePasskeys } from '../data/passkey/canUsePasskeys'
import { passkeyServer } from '../data/passkey/passkeyServer'
import { signInWithPasskey } from '../data/passkey/signInWithPasskey'
import { signInShared } from '../data/shared/signInShared'
import { isSharedComputer } from '../data/shared/tabKey'
import { deleteAllData } from '../data/store/deleteAllData'
import { ServerRefusal } from '../data/sync/askServer'
import type { TextKey } from '../text/catalog'
import { serverFailure } from '../text/serverFailure'
import { t } from '../text/t'
import SyncStatus from '../sync/SyncStatus'
import type { Sync } from '../sync/useSync'
import CodeForm from './CodeForm'
import DeleteAccount from './DeleteAccount'
import EmailForm from './EmailForm'
import Passkeys from './Passkeys'
import { passkeyProblem } from './passkeyProblem'
import RecoveryKey from './RecoveryKey'
import SharedChoice from './SharedChoice'
import SignOut from './SignOut'
import SignOutOthers from './SignOutOthers'
import { useAsk } from './useAsk'
import { forgetSignInLink } from './useSignInLink'

/** What to say for each way the server says no. */
const REFUSALS: Partial<Record<number, TextKey>> = { 400: 'account.wrongEmail', 401: 'account.wrongCode', 429: 'account.tooMany' }
const problemOf = (error: unknown): TextKey => (error instanceof ServerRefusal ? REFUSALS[error.status] : undefined) ?? 'account.unreachable'

/**
 * Signing in and out. Only for a build with a server (serverAddress).
 * @param props.linkToken - From the sign-in link the app was opened with. It's only used after a tap: programs that check
 *   links in emails open them too.
 * @param props.sync - How syncing is going.
 * @param props.onRemoved - The workouts were deleted from this device: load the page again.
 */
export default function Account({ linkToken, sync, onRemoved }: { linkToken: string | undefined, sync: Sync, onRemoved: () => void }): ReactNode {
  const id = useId()
  // null: nobody. undefined: not known yet
  const [email, setEmail] = useState<string | null>()
  const [waiting, setWaiting] = useState(readWaitingCode)
  const [isShared, setIsShared] = useState(waiting?.isShared ?? false)
  const [typedEmail, setTypedEmail] = useState(waiting?.email ?? '')
  const { ask, isBusy, problem, setProblem } = useAsk(problemOf)
  const [server] = useState(() => keyServer(serverAddress() ?? ''))
  const [passphrases] = useState(() => passphraseServer(serverAddress() ?? ''))
  const [passkeys] = useState(() => passkeyServer(serverAddress() ?? ''))
  const [keyChanges, setKeyChanges] = useState(0)
  const [tries, setTries] = useState(0)
  const [isDeleted, setIsDeleted] = useState(false)

  useEffect(() => {
    let isMounted = true
    readAccount().then(
      found => { if (isMounted) { setProblem(''); setEmail(found) } },
      (error: unknown) => { if (isMounted) setProblem(serverFailure(error) ?? t('account.unreachable')) })
    return () => { isMounted = false }
  }, [tries, setProblem])

  const wait = (code: typeof waiting): void => {
    saveWaitingCode(code)
    setWaiting(code)
  }
  /** Each way to sign in goes through here. */
  const signInWith = async (how: (isShared: boolean) => Promise<string>): Promise<void> => {
    // Once it's shared, it stays that way until everything on it is deleted
    const who = isShared || isSharedComputer() ? await signInShared(() => how(true)) : await how(false)
    if (who === null) setProblem(t('shared.hasWorkouts'))
    else signedIn(who)
  }
  const signedIn = (who: string): void => {
    wait(undefined)
    setIsDeleted(false)
    forgetSignInLink()
    setEmail(who)
    // Someone who signs in again has the key already
    sync.run()
  }

  const deleteAll = async (): Promise<void> => {
    await deleteAccount()
    setIsDeleted(true)
    setEmail(null)
    if (isSharedComputer()) {
      await deleteAllData()
      onRemoved()
      return
    }
    await leaveAccount()
    sync.run()
  }

  const choice = !isSharedComputer() && <SharedChoice isShared={isShared} onChange={setIsShared} />
  const content = (): ReactNode => {
    if (linkToken) {
      return <>
        <p>{t(email ? 'account.linkOther' : 'account.link', { email: email ?? '' })}</p>
        {choice}
        <button type="button" className="button-main" aria-disabled={isBusy} onClick={() => {
          void ask(() => signInWith(shared => signIn({ token: linkToken }, shared)))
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
        {isSharedComputer() && <p>{t('shared.signedIn')}</p>}
        <RecoveryKey key={email} email={email} server={server} passphrases={passphrases} onReady={() => { setKeyChanges(count => count + 1); sync.run() }} onRemoved={onRemoved} />
        <SyncStatus sync={sync} />
        {/* Those are for a device of one's own */}
        {!isSharedComputer() && <Passkeys key={`${email} ${String(keyChanges)}`} email={email} server={passkeys} keys={server} passphrases={passphrases} />}
        <SignOut server={server} onSignedOut={() => { setProblem(''); setEmail(null) }} onRemoved={onRemoved} />
        <SignOutOthers />
        <DeleteAccount isBusy={isBusy} isSynced={sync.state === 'done'} isShared={isSharedComputer()} onDelete={() => { void ask(deleteAll) }} />
      </>
    }
    if (waiting) {
      return <CodeForm
        email={waiting.email}
        isBusy={isBusy}
        onCode={code => { void ask(() => signInWith(shared => signIn({ request: waiting.request, code }, shared))) }}
        onAgain={() => { setProblem(''); wait(undefined) }}
      >{choice}</CodeForm>
    }
    return <>
      <EmailForm email={typedEmail} isBusy={isBusy} onChange={setTypedEmail} onSend={() => {
        void ask(async () => { wait({ email: typedEmail.trim(), request: await askForCode(typedEmail), isShared }) })
      }}>{choice}</EmailForm>
      {canUsePasskeys() && <button type="button" className="button-quiet" aria-disabled={isBusy} onClick={() => {
        void ask(async () => {
          try {
            await signInWith(shared => signInWithPasskey(passkeys, shared))
          } catch (error) {
            setProblem(t(passkeyProblem(error)))
          }
        })
      }}>{t('passkey.signIn')}</button>}
    </>
  }

  return <section aria-labelledby={`${id}-title`} className="card grid gap-3">
    <h2 id={`${id}-title`} className="text-lg font-semibold">{t('account.title')}</h2>
    {/* Take this out when real accounts open (web/README.md, "Accounts") */}
    <div role="note" className="rounded-xl bg-tint p-4">
      <p className="font-semibold">{t('account.testTitle')}</p>
      <p>{t('account.testAbout')}</p>
    </div>
    <p role="status" className="empty:hidden">{isDeleted && t('account.deleted')}</p>
    {content()}
    <p role="alert" className="font-semibold">{problem}</p>
  </section>
}

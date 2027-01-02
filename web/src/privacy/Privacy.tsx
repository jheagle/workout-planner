import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { serverAddress } from '../data/account/serverAddress'
import { LOCALE } from '../text/locale'
import { t } from '../text/t'
import { tNodes } from '../text/tNodes'

const REPOSITORY = 'https://github.com/jheagle/workout-planner'
const GITHUB_PAGES = 'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection'

const LAST_CHANGED = new Date(2027, 0, 1)

/** A link that leaves the app, in a tab of its own. */
const away = (href: string, text: string): ReactNode => <a href={href} target="_blank" rel="noreferrer" className="link">{text}</a>

type Part = { title: string, body: ReactNode }

/** The page, in order. It has to stay true: when the app keeps or sends something new, it belongs here. */
const partsOf = (hasAccounts: boolean): readonly Part[] => [
  {
    title: t('privacy.yours.title'),
    body: <>
      <p><strong>{t(hasAccounts ? 'privacy.account.stays' : 'privacy.yours.stays')}</strong> {t(hasAccounts ? 'privacy.account.about' : 'privacy.yours.noAccount')}</p>
      <h3 className="font-semibold">{t('privacy.kept.title')}</h3>
      <ul className="grid list-disc gap-2 ps-5">
        <li>{t('privacy.kept.log')}</li>
        <li>{t('privacy.kept.settings')}</li>
        <li>{t('privacy.kept.problems')}</li>
        {hasAccounts && <li>{t('privacy.account.settings')}</li>}
        <li>{t(hasAccounts ? 'privacy.account.noTracking' : 'privacy.kept.noTracking')}</li>
      </ul>
      <h3 className="font-semibold">{t('privacy.others.title')}</h3>
      {hasAccounts && <p>{t('privacy.account.server')}</p>}
      <p>{tNodes('privacy.others.host', { link: away(GITHUB_PAGES, t('privacy.others.hostLink')) })}</p>
      {hasAccounts && <>
        <h3 className="font-semibold">{t('privacy.plan.title')}</h3>
        <p>{t('privacy.plan.sent')}</p>
        <p>{t('privacy.plan.kept')}</p>
      </>}
    </>
  },
  {
    title: t('privacy.you.title'),
    body: <ul className="grid list-disc gap-2 ps-5">
      <li>{t('privacy.you.files')}</li>
      <li>{t('privacy.you.copy')}</li>
      {hasAccounts && <li>{t('privacy.account.shared')}</li>}
      <li>{t('privacy.you.erase')}{hasAccounts && ` ${t('privacy.account.erase')}`}</li>
    </ul>
  },
  {
    title: t('privacy.protect.title'),
    body: <ul className="grid list-disc gap-2 ps-5">
      <li>{t('privacy.protect.encrypted')}</li>
      <li>{t('privacy.protect.ownSite')}</li>
      <li>{tNodes('privacy.protect.public', { link: away(REPOSITORY, t('privacy.protect.publicLink')) })}</li>
    </ul>
  },
  {
    title: t('privacy.cannot.title'),
    body: <ul className="grid list-disc gap-2 ps-5">
      <li>{t('privacy.cannot.unlocked')}</li>
      <li>{t(hasAccounts ? 'privacy.account.lost' : 'privacy.cannot.lost')}</li>
      <li>{t('privacy.cannot.takenOver')}</li>
      <li>{t('privacy.cannot.framed')}</li>
    </ul>
  }
]

/** Privacy and security, on one page that scrolls. The buttons at the top jump to each part. */
export default function Privacy(): ReactNode {
  const [allParts] = useState(() => partsOf(serverAddress() !== undefined))
  const heading = useRef<HTMLHeadingElement>(null)
  const parts = useRef<Array<HTMLHeadingElement | null>>([])

  // Opened by a link: a screen reader reads its name, and Tab goes on from there
  useEffect(() => { heading.current?.focus() }, [])

  const jump = (index: number): void => {
    const part = parts.current[index]
    part?.focus({ preventScroll: true })
    part?.scrollIntoView({ block: 'start' })
  }

  return <article className="mx-auto grid max-w-3xl gap-4">
    <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">{t('screens.privacy')}</h2>
    <nav aria-label={t('privacy.jump')} className="grid gap-2 sm:grid-cols-2">
      {allParts.map(({ title }, index) => <button key={title} type="button" className="button-tint min-h-12 py-2" onClick={() => { jump(index) }}>{title}</button>)}
    </nav>
    {allParts.map(({ title, body }, index) => <section key={title} className="card grid gap-4">
      <h2 ref={element => { parts.current[index] = element }} tabIndex={-1} className="scroll-mt-8 text-lg font-semibold outline-none">{title}</h2>
      {body}
    </section>)}
    <p className="text-sm text-muted">{t('privacy.changed', { date: LAST_CHANGED.toLocaleDateString(LOCALE, { dateStyle: 'long' }) })}</p>
  </article>
}

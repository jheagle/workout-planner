import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'

const REPOSITORY = 'https://github.com/jheagle/workout-planner'
const GITHUB_PAGES = 'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection'

/** A link that leaves the app, in a tab of its own. */
const away = (href: string, text: string): ReactNode => <a href={href} target="_blank" rel="noreferrer" className="underline">{text}</a>

type Part = { title: string, body: ReactNode }

/** The page, in order. It has to stay true: when the app keeps or sends something new, it belongs here. */
const PARTS: readonly Part[] = [
  {
    title: 'Your privacy',
    body: <>
      <p><strong>Your workouts stay on your phone.</strong> There's no account, and nothing you log is sent to us or anyone else. We can't see it.</p>
      <h3 className="font-semibold">What's kept, and where</h3>
      <ul className="grid list-disc gap-2 ps-5">
        <li>What you log, and what you put back from a backup, is stored in this browser, encrypted.</li>
        <li>A few settings are stored in this browser too, not encrypted: your unit, the day of your last backup, the planned day you started, and that you've seen the intro.</li>
        <li>No cookies, no ads, no tracking.</li>
      </ul>
      <h3 className="font-semibold">What others can see</h3>
      <p>The app is hosted by GitHub. Like any website, GitHub sees your IP address when the app loads or looks for an update, and {away(GITHUB_PAGES, 'says it stores it for security')}. It never gets your workouts.</p>
    </>
  },
  {
    title: "What you're in charge of",
    body: <ul className="grid list-disc gap-2 ps-5">
      <li>Backups and spreadsheets are plain files. Anyone who has them can read them.</li>
      <li>"Copy workouts to the computer" puts your entries on the clipboard, where other apps may read them.</li>
      <li>To erase everything, use "Delete all my data" in Settings. We can't bring it back. Only a backup can.</li>
    </ul>
  },
  {
    title: 'How we protect it',
    body: <ul className="grid list-disc gap-2 ps-5">
      <li>Everything you log is encrypted on your phone (AES-256), and the app notices if it was changed.</li>
      <li>The app may only run its own files and talk to its own site.</li>
      <li>The code is public, so {away(REPOSITORY, 'anyone can check this')}.</li>
    </ul>
  },
  {
    title: "What we can't do",
    body: <ul className="grid list-disc gap-2 ps-5">
      <li>The key is on your phone, and the app opens without asking for it. So someone using your unlocked phone can read your workouts.</li>
      <li>If you lose the phone, or clear the browser's data, your workouts are gone unless you have a backup.</li>
      <li>The app's code comes from our site each time it updates. If someone took over the site, they could change the app. That's true of any web app.</li>
      <li>Another site can show this app inside a frame. Our host can't send the setting that stops it.</li>
    </ul>
  }
]

/** Privacy and security, on one page that scrolls. The buttons at the top jump to each part. */
export default function Privacy(): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null)
  const parts = useRef<Array<HTMLHeadingElement | null>>([])

  // Opened by a link: a screen reader reads its name, and Tab goes on from there
  useEffect(() => { heading.current?.focus() }, [])

  const jump = (index: number): void => {
    const part = parts.current[index]
    part?.focus({ preventScroll: true })
    part?.scrollIntoView({ block: 'start' })
  }

  return <article className="mx-auto grid max-w-3xl gap-8">
    <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">Privacy and security</h2>
    <nav aria-label="On this page" className="grid gap-2 sm:grid-cols-2">
      {PARTS.map(({ title }, index) => <button key={title} type="button" onClick={() => { jump(index) }}>{title}</button>)}
    </nav>
    {PARTS.map(({ title, body }, index) => <section key={title} className="grid gap-4">
      <h2 ref={element => { parts.current[index] = element }} tabIndex={-1} className="scroll-mt-4 text-xl font-semibold outline-none">{title}</h2>
      {body}
    </section>)}
    <p>Last changed December 24, 2026.</p>
  </article>
}

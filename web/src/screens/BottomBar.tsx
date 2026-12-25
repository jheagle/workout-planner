import type { ReactNode } from 'react'
import { t } from '../text/t'
import type { Screen } from './screens'
import { MAIN_SCREENS } from './screens'

/** The way to each main screen, always in reach of a thumb. */
export default function BottomBar({ current }: { current: Screen }): ReactNode {
  return <nav aria-label={t('screens.label')} data-tour="screens" className="border-t border-neutral-300 pb-[env(safe-area-inset-bottom)]">
    <ul className="mx-auto grid max-w-3xl grid-cols-3">
      {MAIN_SCREENS.map(screen => <li key={screen}>
        <a
          href={`#${screen}`}
          aria-current={screen === current ? 'page' : undefined}
          className="grid min-h-14 place-items-center border-t-4 border-transparent aria-[current=page]:border-current aria-[current=page]:font-semibold"
        >{t(`screens.${screen}`)}</a>
      </li>)}
    </ul>
  </nav>
}

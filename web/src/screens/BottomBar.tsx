import type { ReactNode } from 'react'
import Icon from '../components/Icon'
import { t } from '../text/t'
import type { Screen } from './screens'
import { MAIN_SCREENS } from './screens'

/** The way to each main screen, always in reach of a thumb. */
export default function BottomBar({ current }: { current: Screen }): ReactNode {
  return <nav aria-label={t('screens.label')} data-tour="screens" className="border-t border-rule bg-card pb-[env(safe-area-inset-bottom)]">
    <ul className="mx-auto grid max-w-3xl grid-cols-3">
      {MAIN_SCREENS.map(screen => <li key={screen}>
        <a
          href={`#${screen}`}
          aria-current={screen === current ? 'page' : undefined}
          className="group grid min-h-16 place-content-center justify-items-center gap-0.5 text-sm text-muted aria-[current=page]:font-semibold aria-[current=page]:text-accent"
        >
          <span className="rounded-full px-5 py-0.5 group-aria-[current=page]:bg-tint"><Icon name={screen} /></span>
          {t(`screens.${screen}`)}
        </a>
      </li>)}
    </ul>
  </nav>
}

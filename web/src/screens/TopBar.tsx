import type { ReactNode } from 'react'
import Icon from '../components/Icon'
import { t } from '../text/t'
import type { Screen } from './screens'

/**
 * The app's name, and the way into Settings, or back out of a screen that covers the main ones.
 * @param props.back - The screen to go back to. None on a main screen.
 */
export default function TopBar({ back }: { back: Screen | undefined }): ReactNode {
  return <header className="border-b border-rule bg-card px-4">
    <div className="mx-auto flex max-w-3xl items-center justify-between">
      <h1 className="text-lg font-semibold">{t('app.name')}</h1>
      {/* One link that changes, so the keyboard's place is kept */}
      <a data-tour="settings" href={`#${back ?? 'settings'}`} className="-me-3 flex min-h-12 items-center gap-2 px-3 text-sm font-medium text-muted">
        {back ? t('topBar.done') : <><Icon name="settings" />{t('screens.settings')}</>}
      </a>
    </div>
  </header>
}

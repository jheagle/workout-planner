import type { ReactNode } from 'react'
import type { MainScreen } from './screens'

/**
 * The app's name, and the way in and out of Settings.
 * @param props.isSettings - Whether Settings is open.
 * @param props.back - The screen to go back to from there.
 */
export default function TopBar({ isSettings, back }: { isSettings: boolean, back: MainScreen }): ReactNode {
  return <header className="border-b border-neutral-300 px-4">
    <div className="mx-auto flex max-w-3xl items-center justify-between">
      <h1 className="text-xl font-semibold">Workout Planner</h1>
      {/* One link that changes, so the keyboard's place is kept */}
      <a data-tour="settings" href={isSettings ? `#${back}` : '#settings'} className="-me-3 flex min-h-12 items-center gap-1 px-3 underline">
        {isSettings ? 'Done' : <><span aria-hidden="true">⚙{'\uFE0E'}</span> Settings</>}
      </a>
    </div>
  </header>
}

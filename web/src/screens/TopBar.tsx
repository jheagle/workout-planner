import type { ReactNode } from 'react'
import type { Screen } from './screens'

/**
 * The app's name, and the way into Settings, or back out of a screen that covers the main ones.
 * @param props.back - The screen to go back to. None on a main screen.
 */
export default function TopBar({ back }: { back: Screen | undefined }): ReactNode {
  return <header className="border-b border-neutral-300 px-4">
    <div className="mx-auto flex max-w-3xl items-center justify-between">
      <h1 className="text-xl font-semibold">Workout Planner</h1>
      {/* One link that changes, so the keyboard's place is kept */}
      <a data-tour="settings" href={`#${back ?? 'settings'}`} className="-me-3 flex min-h-12 items-center gap-1 px-3 underline">
        {back ? 'Done' : <><span aria-hidden="true">⚙{'\uFE0E'}</span> Settings</>}
      </a>
    </div>
  </header>
}

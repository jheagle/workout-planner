import type { ReactNode } from 'react'
import type { MainScreen } from './screens'

/** The next thing to do, as a button that goes to another main screen. */
export default function NextStep({ screen, children }: { screen: MainScreen, children: ReactNode }): ReactNode {
  return <a href={`#${screen}`} className="button-main flex min-h-12 items-center justify-center rounded-lg px-4 text-center">{children}</a>
}

import type { ReactNode } from 'react'
import { t } from '../text/t'

type ExampleProps = {
  /** What the picture shows. Screen readers get this instead of the picture. */
  caption: string,
  /** The app's own parts, filled with made-up data. Nothing in it can be pressed. */
  children: ReactNode
}

/** A picture of how a screen looks once it has data, clearly marked as an example. */
export default function Example({ caption, children }: ExampleProps): ReactNode {
  return <figure className="grid gap-3 rounded-xl border-2 border-dashed border-rule p-3">
    <figcaption className="text-sm text-muted">
      <span className="me-2 rounded-full bg-tint px-2 py-0.5 font-semibold text-accent">{t('example.badge')}</span>{' '}
      {caption}
    </figcaption>
    <div inert className="min-w-0 [&_details]:hidden">{children}</div>
  </figure>
}

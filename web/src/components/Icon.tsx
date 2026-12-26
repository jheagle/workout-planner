import type { ReactNode } from 'react'

/** The lines of each icon, on a grid of 24 by 24. */
const LINES = {
  plan: 'M8 3v4M16 3v4M4 10h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM9 15l2 2 4-4',
  today: 'M2 12h20M5 8v8M8 5v14M16 5v14M19 8v8',
  progress: 'M4 4v14a2 2 0 0 0 2 2h14M8 15l4-5 3 3 5-7',
  settings: 'M4 7h8M18 7h2M4 17h2M12 17h8M15 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM9 14a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
  update: 'M12 3v11M7 10l5 5 5-5M5 20h14',
  done: 'M5 13l4 4L19 7',
  remove: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'
} as const

/**
 * A small line drawing in the colour of the text around it. Screen readers skip it: the words are next to it, or in its
 * button's label.
 * @param props.name - Which one.
 */
export default function Icon({ name }: { name: keyof typeof LINES }): ReactNode {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d={LINES[name]} />
  </svg>
}

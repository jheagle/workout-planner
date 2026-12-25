import type { ReactNode } from 'react'
import './celebration.css'

const DOTS = 10
const COLOURS = ['var(--color-accent)', 'var(--blue)', 'var(--amber)']
const BURSTS = [{ x: 42, y: 62, size: 30 }, { x: 116, y: 66, size: 26 }, { x: 82, y: 34, size: 28 }]

function Fireworks(): ReactNode {
  return <svg viewBox="0 0 160 100" className="h-28">
    {BURSTS.map(({ x, y, size }, burst) => <g key={x} className="celebration-burst" style={{ animationDelay: `${String(burst * 0.25)}s` }} fill={COLOURS[burst]}>
      {Array.from({ length: DOTS }, (_, dot) => {
        const angle = 2 * Math.PI * dot / DOTS
        return [1, 0.55].map((far, ring) => <circle key={`${String(dot)} ${String(ring)}`} cx={x + size * far * Math.cos(angle)} cy={y + size * far * Math.sin(angle)} r={3 - ring} />)
      })}
    </g>)}
  </svg>
}

/** Two friends from behind, one with a hand on the other's back. */
function Pat(): ReactNode {
  return <svg viewBox="0 0 160 120" className="h-28">
    <g fill="var(--blue)">
      <circle cx="46" cy="42" r="17" />
      <path d="M16 120V96a30 30 0 0 1 60 0v24Z" />
    </g>
    <g fill="var(--color-accent)" stroke="var(--color-accent)">
      <circle cx="122" cy="36" r="17" stroke="none" />
      <path d="M92 120V90a30 30 0 0 1 60 0v30Z" stroke="none" />
      <g className="celebration-pat">
        <path d="M106 76 84 98 56 88" fill="none" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="54" cy="87" r="9" fill="var(--amber)" stroke="none" />
      </g>
    </g>
  </svg>
}

const PICTURES = [
  () => <span className="celebration-clap text-7xl leading-28">👏</span>,
  Fireworks,
  Pat
]

/**
 * Clapping hands, fireworks or a pat on the back. Screen readers skip it: the words are next to it.
 * @param props.number - Each next number gives another one.
 */
export default function CelebrationPicture({ number }: { number: number }): ReactNode {
  const Picture = PICTURES[number % PICTURES.length]
  return <div aria-hidden="true" className="celebration grid h-28 place-items-center">{Picture && <Picture />}</div>
}

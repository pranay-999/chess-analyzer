// The big ⏮ ‹ ▶ › ⏭ buttons under the move list. `extra` adds buttons (e.g. flip board).

import type { ReactNode } from 'react'

/** Bold chevrons like Chess.com's, drawn as SVG so they're crisp at any size (and use the text colour). */
const ICONS = {
  first: <><path d="M6 5v14" /><path d="M18 5l-7 7 7 7" /></>,
  prev: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  last: <><path d="M18 5v14" /><path d="M6 5l7 7-7 7" /></>,
}
function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
         strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
  )
}

export default function NavButtons({ onFirst, onPrev, onNext, onLast, onPlay, playing = false, extra }: {
  onFirst: () => void
  onPrev: () => void
  onNext: () => void
  onLast: () => void
  onPlay?: () => void   // optional ▶ autoplay through the game
  playing?: boolean
  extra?: ReactNode
}) {
  return (
    <div className="nav-buttons">
      <button className="nav-btn" onClick={onFirst} title="First move (Home)" aria-label="First move">{<Icon name="first" />}</button>
      <button className="nav-btn" onClick={onPrev} title="Previous move (←)" aria-label="Previous move">{<Icon name="prev" />}</button>
      {onPlay && (
        <button className="nav-btn" onClick={onPlay} title={playing ? 'Pause' : 'Play through the game'}
                aria-label={playing ? 'Pause' : 'Play'}>
          <svg className="nav-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {playing ? <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></> : <path d="M7 4.5v15l13-7.5z" />}
          </svg>
        </button>
      )}
      <button className="nav-btn" onClick={onNext} title="Next move (→)" aria-label="Next move">{<Icon name="next" />}</button>
      <button className="nav-btn" onClick={onLast} title="Last move (End)" aria-label="Last move">{<Icon name="last" />}</button>
      {extra}
    </div>
  )
}

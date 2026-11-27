// Round 112: the pieces the welcome, sign-in and first-run screens share, in the app's own look
// (off-white page, serif titles, white groups, plum buttons, food-emoji photo tiles). Approved on
// the diner redesign canvas ("Welcome & first run"). No hooks, so server pages can use them too.
import type { ReactNode } from 'react'
import { Wordmark } from '@/components/wordmark'

/** The off-white page with the wordmark on the left and one thing on the right. */
export function OnboardPage({
  right,
  children,
  wide = false,
}: {
  right?: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  return (
    <main className="onboard min-h-screen bg-background">
      <div className={`onboard-column ${wide ? 'onboard-wide' : ''}`}>
        <header className="onboard-head">
          <Wordmark height={30} />
          {right}
        </header>
        {children}
      </div>
    </main>
  )
}

const TILES = [
  { emoji: '🍜', name: 'Hana Ramen', sub: '4.5 /5', bg: 'linear-gradient(135deg,#D8C3A5,#9C7B57)' },
  { emoji: '🥙', name: 'Saffron Table', sub: 'Want to try', bg: 'linear-gradient(135deg,#E9B98A,#C9744A)' },
  { emoji: '🌮', name: 'Taquería Sol', sub: '5.0 /5', bg: 'linear-gradient(135deg,#F0C987,#C46A3B)' },
]

/** Three tilted photo tiles, like places on your map. */
export function Collage({ small = false }: { small?: boolean }) {
  return (
    <div className={`onboard-collage ${small ? 'onboard-collage-small' : ''}`} aria-hidden="true">
      {TILES.map((tile) => (
        <span key={tile.name} className="onboard-tile" style={{ background: tile.bg }}>
          <span className="onboard-tile-emoji">{tile.emoji}</span>
          <span className="onboard-tile-text">
            <span className="onboard-tile-name">{tile.name}</span>
            <span className="onboard-tile-sub">{tile.sub}</span>
          </span>
        </span>
      ))}
    </div>
  )
}

/** A grey label over a white group. */
export function OnGroup({
  label,
  children,
  className = '',
}: {
  label?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`onboard-group-wrap ${className}`}>
      {label && <h2 className="onboard-label">{label}</h2>}
      <div className="onboard-group">{children}</div>
    </section>
  )
}

/** A row with a round emoji on the left. */
export function OnRow({ emoji, title, children }: { emoji: string; title: string; children: ReactNode }) {
  return (
    <div className="onboard-row">
      <span className="onboard-row-emoji" aria-hidden="true">
        {emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        <span className="block text-sm leading-5 text-muted-foreground">{children}</span>
      </span>
    </div>
  )
}

/** The white pill in the top right (Sign out, Sign in…). */
export function TopPill({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button className="onboard-pill" onClick={onClick}>
      {children}
    </button>
  )
}

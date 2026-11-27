'use client'
// Round 107: the photo-first pieces of the diner side (Aidan's pick from the "more modern"
// mock-ups) — photo cards you swipe sideways, round photos in lists, and a warm colour block
// standing in when a place or dish has no photo yet.
import { useDataSaver } from '@/lib/data-saver'
import { useContext } from 'react'
import { Bookmark } from 'lucide-react'
import type { Place } from '@/hooks/use-crumbs-data'
import { ThumbImg } from './thumb-img'
import { ScaleContext } from './score-input'
import { foodEmoji } from '@/lib/food-emoji'

/** The photo that stands for a place: its cover, else the newest visit photo, else a dish photo. */
export function placePhoto(place: Place): string | null {
  if (place.photo_path) return place.photo_path
  const visits = [...(place.place_visits ?? [])].sort((a, b) =>
    (b.visited_on ?? '').localeCompare(a.visited_on ?? ''),
  )
  for (const visit of visits) if (visit.photo_paths?.length) return visit.photo_paths[0]
  return place.dishes?.find((dish) => dish.photo_path)?.photo_path ?? null
}

/** Round 111: the emoji on a place's colour block when it has no photo (from cuisine + name). */
export function placeEmoji(place: Pick<Place, 'name' | 'cuisine'>) {
  return foodEmoji(place.cuisine, place.name)
}

const WARM = [
  ['#e9b98a', '#c9744a'],
  ['#f2d48b', '#d9973c'],
  ['#e8a3a0', '#b9534f'],
  ['#d8c3a5', '#9c7b57'],
  ['#f0c987', '#c46a3b'],
  ['#bfd8a7', '#6e9a4e'],
]
/** The two colours of the warm block for a name (also used when drawing share pictures). */
export function warmPair(seed: string): [string, string] {
  let hash = 0
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  const [a, b] = WARM[Math.abs(hash) % WARM.length]
  return [a, b]
}
/** A warm colour block picked from the name, so the same place always gets the same one. */
export function swatch(seed: string) {
  const [a, b] = warmPair(seed)
  return `linear-gradient(135deg, ${a}, ${b})`
}

/** A photo, or the colour block with a food emoji when there isn't one (Round 111). */
export function Photo({
  path,
  seed,
  alt,
  emoji,
  className = '',
  style,
  always = false,
}: {
  /** #339: load even with Data saver on (a place's own page) */
  always?: boolean
  path: string | null | undefined
  seed: string
  alt: string
  /** the emoji on the colour block; worked out from `seed` (the name) when not given */
  emoji?: string
  className?: string
  style?: React.CSSProperties
}) {
  const saver = useDataSaver()
  return (
    <span className={`pf-photo ${className}`} style={{ background: swatch(seed), ...style }}>
      {path && (always || !saver) ? (
        <ThumbImg path={path} alt={alt} className="pf-photo-img" />
      ) : (
        <span className="pf-photo-emoji" aria-hidden="true">
          <span>{emoji ?? foodEmoji(seed)}</span>
        </span>
      )}
    </span>
  )
}

/** "4.5 /5" (or "/10" on a ten-point group). */
export function OutOf({ value }: { value: string }) {
  const scale = useContext(ScaleContext)
  const max = scale === '10' ? 10 : 5
  // #337 (Round 130): screen readers say "4.5 out of 5", not "4.5 slash 5"
  return (
    <span className="pf-outof">
      <span aria-hidden="true">
        {value}
        <small> /{max}</small>
      </span>
      <span className="sr-only">
        {value} out of {max}
      </span>
    </span>
  )
}

/** A tall photo card with the name over the picture, for rows you swipe sideways. */
export function PhotoCard({
  title,
  sub,
  path,
  seed,
  emoji,
  onClick,
  saved = false,
  label,
}: {
  title: string
  sub?: string
  path: string | null | undefined
  seed: string
  emoji?: string
  onClick: () => void
  saved?: boolean
  label?: string
}) {
  return (
    <button type="button" className="pf-card" onClick={onClick} aria-label={label ?? `Open ${title}`}>
      <Photo path={path} seed={seed} emoji={emoji} alt="" className="pf-card-photo" />
      {saved && (
        <span className="pf-card-mark" aria-hidden="true">
          <Bookmark size={14} fill="currentColor" />
        </span>
      )}
      <span className="pf-card-text">
        <span className="pf-card-title">{title}</span>
        {sub && <span className="pf-card-sub">{sub}</span>}
      </span>
    </button>
  )
}

/** A heading with an optional "See all" on the right. */
export function PfHead({
  title,
  action,
  onAction,
}: {
  title: string
  action?: string
  onAction?: () => void
}) {
  return (
    <div className="pf-head">
      <h2 className="pf-head-title">{title}</h2>
      {action && onAction && (
        <button type="button" className="pf-head-link" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  )
}

/** A sideways row of cards that runs to the screen's edges. */
export function PfStrip({ children }: { children: React.ReactNode }) {
  return <div className="pf-strip">{children}</div>
}

'use client'
// #319 (Round 126): Stats & memories › a calendar of eating out. Each day you logged a visit shows
// its photo (or the place's food emoji); tap a day to open that place.
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Images } from 'lucide-react'
import type { Place } from '@/hooks/use-crumbs-data'
import { toast } from 'sonner'
import { byDay, monthGrid, outings } from '@/lib/food-calendar'
import { photoUrl } from '@/lib/photos'
import { collageCard, sharePicture } from '@/lib/story-card'
import { localDay } from '@/lib/youre-here'
import { Photo, placeEmoji } from './photo-first'

export function FoodCalendar({ places, onSelect }: { places: Place[]; onSelect?: (place: Place) => void }) {
  const now = new Date()
  const [at, setAt] = useState({ year: now.getFullYear(), month: now.getMonth() })
  const days = useMemo(() => byDay(places.flatMap((place) => place.place_visits ?? [])), [places])
  // #359 (Round 137): days out with 4+ photos get a collage
  const nights = useMemo(() => outings(places.flatMap((place) => place.place_visits ?? [])), [places])
  const [making, setMaking] = useState<string | null>(null)
  const byId = useMemo(() => new Map(places.map((place) => [place.id, place])), [places])
  const weeks = monthGrid(at.year, at.month)
  const title = new Date(at.year, at.month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const count = weeks.flat().filter((day) => day && days.has(day)).length
  const today = localDay()
  const step = (by: number) =>
    setAt(({ year, month }) => {
      const next = new Date(year, month + by, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  return (
    <section className="surface flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h3 className="card-heading min-w-0 flex-1">{title}</h3>
        <button className="icon-btn" aria-label="Last month" onClick={() => step(-1)}>
          <ChevronLeft size={18} />
        </button>
        <button
          className="icon-btn"
          aria-label="Next month"
          disabled={at.year === now.getFullYear() && at.month === now.getMonth()}
          onClick={() => step(1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="cal-grid" role="group" aria-label={`${title}: ${count} day${count === 1 ? '' : 's'} out`}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={i} className="cal-head" aria-hidden="true">
            {d}
          </span>
        ))}
        {weeks.flat().map((day, i) => {
          if (!day) return <span key={i} className="cal-day cal-blank" />
          const visits = days.get(day)
          const place = visits ? byId.get(visits[0].place_id) : undefined
          const n = Number(day.slice(8))
          if (!visits || !place)
            return (
              <span key={day} className={`cal-day ${day === today ? 'cal-today' : ''}`}>
                <span className="cal-num">{n}</span>
              </span>
            )
          return (
            <button
              key={day}
              className="cal-day cal-out"
              aria-label={`${n}: ${visits.map((v) => byId.get(v.place_id)?.name).filter(Boolean).join(', ')}`}
              onClick={() => onSelect?.(place)}
            >
              <Photo path={visits[0].photo} seed={place.name} emoji={placeEmoji(place)} alt="" className="cal-photo" />
              <span className="cal-num cal-num-on">{n}</span>
              {visits.length > 1 && <span className="cal-more">{visits.length}</span>}
            </button>
          )
        })}
      </div>
      <p className="text-sm text-muted-foreground">
        {count ? `${count} day${count === 1 ? '' : 's'} out this month` : 'No visits logged this month'}
      </p>
      {nights
        .filter((night) => night.day.startsWith(`${at.year}-${String(at.month + 1).padStart(2, '0')}`))
        .map((night) => {
          const names = night.places.map((id) => byId.get(id)?.name).filter(Boolean) as string[]
          const title = names.length > 2 ? `${names[0]}, ${names[1]} and ${names.length - 2} more` : names.join(' and ')
          const date = new Date(`${night.day}T12:00:00`).toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })
          async function make() {
            setMaking(night.day)
            try {
              const blob = await collageCard({
                photos: night.photos.map((p) => photoUrl(p)).filter(Boolean) as string[],
                title,
                date,
              })
              await sharePicture(blob, `crumbs-${night.day}.png`)
            } catch {
              toast.error('Couldn’t make the collage')
            } finally {
              setMaking(null)
            }
          }
          return (
            <button key={night.day} className="surface-soft flex items-center gap-3 text-left" disabled={making === night.day} onClick={make}>
              <Images size={20} className="shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{making === night.day ? 'Making your collage…' : 'Make a collage'}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {date} · {title} · {night.photos.length} photos
                </span>
              </span>
            </button>
          )
        })}
    </section>
  )
}

'use client'
// #367 (Round 141): new places near your group's spots, from the City's food-safety inspections
// (a first inspection in the last ~10 weeks usually means it just opened). Toronto only.
import { useEffect, useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'
import type { Place } from '@/hooks/use-crumbs-data'
import { INSPECTION_CREDIT, INSPECTION_LINK, inToronto } from '@/lib/inspection'
import { niceName, notSaved, type NewPlace } from '@/lib/new-nearby'

const KM_KEY = 'crumbs-new-nearby-km'
const DEMO: NewPlace[] = [
  { id: 'd1', name: 'NOODLE BAR KAI', address: '412 Queen St W', type: 'Restaurant', lat: 43.649, lng: -79.396, firstSeen: '2026-10-21', km: 0.6 },
  { id: 'd2', name: 'PAN DULCE BAKERY', address: '88 Augusta Ave', type: 'Bakery', lat: 43.652, lng: -79.401, firstSeen: '2026-11-09', km: 1.1 },
]

/** Where to look: Home, else up to 3 places the group goes to most. */
function anchors(places: Place[], home: { lat: number; lng: number } | null) {
  if (home) return [home]
  return places
    .filter((p) => p.latitude !== null && p.longitude !== null)
    .sort((a, b) => (b.place_visits?.length ?? 0) - (a.place_visits?.length ?? 0))
    .slice(0, 3)
    .map((p) => ({ lat: p.latitude!, lng: p.longitude! }))
}

export function NewNearby({ places, home, demo }: { places: Place[]; home: { lat: number; lng: number } | null; demo: boolean }) {
  const points = useMemo(() => anchors(places, home).filter((p) => inToronto(p.lat, p.lng)), [places, home])
  const [km, setKm] = useState(() => {
    try {
      return Number(localStorage.getItem(KM_KEY)) || 2
    } catch {
      return 2
    }
  })
  const [found, setFound] = useState<NewPlace[] | null>(demo ? DEMO : null)
  const key = JSON.stringify(points.map((p) => [p.lat.toFixed(3), p.lng.toFixed(3)]))
  useEffect(() => {
    if (demo || !points.length) return
    let live = true
    fetch('/api/new-nearby', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ points, km }) })
      .then((r) => r.json())
      .then((body) => live && setFound(body.places ?? []))
      .catch(() => live && setFound([]))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, key, km])
  const list = useMemo(() => (found ? notSaved(found, places) : []), [found, places])
  if (!points.length && !demo) return null
  if (!list.length && found !== null && km === 5) return null
  const pickKm = (n: number) => {
    setKm(n)
    try {
      localStorage.setItem(KM_KEY, String(n))
    } catch {}
  }
  return (
    <section className="surface flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="card-heading flex items-center gap-2">
          <Sparkles size={18} className="shrink-0 text-primary" aria-hidden="true" /> New near you
        </h3>
        <div className="flex gap-1" role="radiogroup" aria-label="How far">
          {[1, 2, 5].map((n) => (
            <button key={n} role="radio" aria-checked={km === n} className={`chip chip-sm ${km === n ? 'chip-active' : ''}`} onClick={() => pickKm(n)}>
              {n} km
            </button>
          ))}
        </div>
      </div>
      {found === null ? (
        <p className="text-sm text-muted-foreground">Looking…</p>
      ) : !list.length ? (
        <p className="text-sm text-muted-foreground">Nothing new within {km} km lately.</p>
      ) : (
        list.slice(0, 5).map((p) => (
          <div key={p.id} className="surface-soft flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{niceName(p.name)}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {p.km} km · {niceName(p.address)} · since {new Date(`${p.firstSeen}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </span>
            </span>
            <button
              className="secondary !min-h-9 shrink-0 text-sm"
              onClick={() => window.dispatchEvent(new CustomEvent('crumbs:add', { detail: { name: `${niceName(p.name)} ${p.address}` } }))}
            >
              Add
            </button>
          </div>
        ))
      )}
      <a className="text-[0.625rem] text-muted-foreground" href={INSPECTION_LINK} target="_blank" rel="noreferrer">
        From the City&apos;s DineSafe inspections. {INSPECTION_CREDIT}
      </a>
    </section>
  )
}

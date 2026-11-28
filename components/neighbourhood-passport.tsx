'use client'
// #381 (Round 148): the Toronto neighbourhood passport. Colour in the City's 158 neighbourhoods
// as your group eats in them. Boundaries come from the City (via /api/neighbourhoods); which
// neighbourhood each place is in is worked out on the phone.
import { useEffect, useMemo, useState } from 'react'
import type { Place } from '@/hooks/use-crumbs-data'
import { HOODS_CREDIT, HOODS_TOTAL, hoodPaths, hoodsFor, type Hood } from '@/lib/neighbourhoods'
import { inToronto } from '@/lib/inspection'
import { useCountUp } from '@/lib/motion'

const DEMO: Hood[] = (() => {
  // a small made-up grid standing in for the city in the demo
  const out: Hood[] = []
  const names = ['Trinity-Bellwoods', 'Little Portugal', 'Dufferin Grove', 'Palmerston-Little Italy', 'Kensington-Chinatown', 'Annex', 'Wellington Place', 'Fort York-Liberty Village', 'Roncesvalles', 'High Park North', 'Junction Area', 'Dovercourt Village']
  names.forEach((name, i) => {
    const x = -79.45 + (i % 4) * 0.02
    const y = 43.64 + Math.floor(i / 4) * 0.015
    out.push({ name, code: String(i), polys: [[[[x, y], [x + 0.02, y], [x + 0.02, y + 0.015], [x, y + 0.015], [x, y]]]] })
  })
  return out
})()

export function NeighbourhoodPassport({ places, demo }: { places: Place[]; demo: boolean }) {
  const toronto = useMemo(
    () => places.filter((p) => p.status === 'Been' && inToronto(p.latitude, p.longitude)).map((p) => ({ id: p.id, lat: p.latitude!, lng: p.longitude! })),
    [places],
  )
  const [hoods, setHoods] = useState<Hood[] | null>(demo ? DEMO : null)
  useEffect(() => {
    if (demo || !toronto.length) return
    let live = true
    fetch('/api/neighbourhoods')
      .then((r) => r.json())
      .then((body) => live && setHoods(body.hoods ?? []))
      .catch(() => live && setHoods([]))
    return () => {
      live = false
    }
  }, [demo, toronto.length])
  const where = useMemo(() => (hoods ? hoodsFor(toronto, hoods) : {}), [hoods, toronto])
  const count = useMemo(() => {
    const m = new Map<string, number>()
    Object.values(where).forEach((n) => m.set(n, (m.get(n) ?? 0) + 1))
    return m
  }, [where])
  const map = useMemo(() => (hoods?.length ? hoodPaths(hoods) : null), [hoods])
  const shown = useCountUp(count.size, 900)
  if (!toronto.length || !hoods?.length || !map) return null
  const total = demo ? hoods.length : HOODS_TOTAL
  const list = [...count.entries()].sort((a, b) => b[1] - a[1])
  return (
    <section className="surface flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-serif text-2xl font-bold">Toronto neighbourhoods</h2>
        <span className="text-sm text-muted-foreground">
          <strong className="font-serif text-xl text-primary">{shown}</strong> of {total}
        </span>
      </div>
      <svg viewBox={`0 0 ${map.w} ${map.h}`} className="hood-map" role="img" aria-label={`${count.size} of ${total} Toronto neighbourhoods: ${list.map(([n]) => n).join(', ')}`}>
        {map.paths.map((p, i) => (
          <path key={p.name} d={p.d} className={count.has(p.name) ? 'hood-on' : 'hood-off'} style={count.has(p.name) ? { animationDelay: `${(i % 20) * 40}ms` } : undefined}>
            <title>{p.name}</title>
          </path>
        ))}
      </svg>
      {list.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {list.slice(0, 12).map(([name, n]) => (
            <span key={name} className="chip chip-sm">
              {name} <span className="opacity-60">{n}</span>
            </span>
          ))}
          {list.length > 12 && <span className="chip chip-sm">+{list.length - 12} more</span>}
        </div>
      )}
      <p className="text-[0.625rem] text-muted-foreground">{HOODS_CREDIT}</p>
    </section>
  )
}

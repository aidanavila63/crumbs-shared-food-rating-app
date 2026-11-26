'use client'
// U20 (Round 110): the latest Toronto Public Health food-safety inspection, one quiet line on a
// place. Only for places inside Toronto; nothing shows when there's no match or the City's
// portal doesn't answer.
import { useEffect, useState } from 'react'
import { ShieldAlert, ShieldCheck } from 'lucide-react'
import type { Place } from '@/hooks/use-crumbs-data'
import {
  INSPECTION_CREDIT,
  INSPECTION_LINK,
  inToronto,
  inspectionLine,
  type Inspection,
} from '@/lib/inspection'

const DEMO: Inspection = { status: 'Pass', date: '2026-10-14', infractions: 0 }
// One lookup per place while the app is open (the line can show in two spots).
const asked = new Map<string, Promise<Inspection | null>>()
function lookUp(url: string) {
  if (!asked.has(url))
    asked.set(
      url,
      fetch(url)
        .then((response) => (response.ok ? response.json() : null))
        .then((body) => (body?.inspection ?? null) as Inspection | null)
        .catch(() => {
          asked.delete(url)
          return null
        }),
    )
  return asked.get(url)!
}

/** Round 111: always in Hours & info; near the top of a place only when it wasn't a pass. */
export function InspectionLine({
  place,
  demo,
  where = 'info',
}: {
  place: Place
  demo: boolean
  where?: 'top' | 'info'
}) {
  const toronto = inToronto(place.latitude, place.longitude)
  const [found, setFound] = useState<Inspection | null>(null)
  useEffect(() => {
    if (!toronto || !place.formatted_address || demo) return
    let live = true
    const url = `/api/inspection?name=${encodeURIComponent(place.name)}&address=${encodeURIComponent(place.formatted_address)}`
    lookUp(url).then((inspection) => live && setFound(inspection))
    return () => {
      live = false
    }
  }, [toronto, place.name, place.formatted_address, demo])
  // The demo's sample places aren't in Toronto, so it shows a sample line on every place.
  const shown = demo ? DEMO : found
  if (!shown) return null
  const good = shown.status === 'Pass'
  if (where === 'top' && good) return null
  return (
    <a
      className={`inspection-line ${good ? '' : 'inspection-line-warn'}`}
      href={INSPECTION_LINK}
      target="_blank"
      rel="noopener noreferrer"
      title={INSPECTION_CREDIT}
    >
      {good ? <ShieldCheck size={18} aria-hidden="true" /> : <ShieldAlert size={18} aria-hidden="true" />}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">
          {inspectionLine(shown)}
          {shown.infractions > 0 &&
            ` · ${shown.infractions} infraction${shown.infractions === 1 ? '' : 's'} noted`}
        </span>
        <span className="block text-xs text-muted-foreground">
          Toronto Public Health inspection · City of Toronto open data
        </span>
      </span>
    </a>
  )
}

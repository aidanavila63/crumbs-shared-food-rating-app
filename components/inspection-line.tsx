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

export function InspectionLine({ place, demo }: { place: Place; demo: boolean }) {
  const toronto = inToronto(place.latitude, place.longitude)
  const [found, setFound] = useState<Inspection | null>(null)
  useEffect(() => {
    if (!toronto || !place.formatted_address || demo) return
    let live = true
    const url = `/api/inspection?name=${encodeURIComponent(place.name)}&address=${encodeURIComponent(place.formatted_address)}`
    fetch(url)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => live && setFound(body?.inspection ?? null))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [toronto, place.name, place.formatted_address, demo])
  // The demo's sample places aren't in Toronto, so it shows a sample line on every place.
  const shown = demo ? DEMO : found
  if (!shown) return null
  const good = shown.status === 'Pass'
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

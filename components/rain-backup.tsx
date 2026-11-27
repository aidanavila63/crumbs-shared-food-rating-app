'use client'
// #324 (Round 127): a plan at a patio place in the next 2 days, with rain forecast for that hour,
// gets a line offering Plan B. Open-Meteo (free, no key); nothing is stored.
import { useEffect, useState } from 'react'
import type { Place } from '@/hooks/use-crumbs-data'
import { hasPatio, rainForPlan } from '@/lib/weather'

export function RainBackup({ place, startsAt, onPlanB }: { place: Place; startsAt: string | null; onPlanB: () => void }) {
  const [rain, setRain] = useState<{ chance: number; snow: boolean } | null>(null)
  const check = hasPatio(place) && startsAt && place.latitude !== null && place.longitude !== null
  useEffect(() => {
    if (!check) return
    let live = true
    rainForPlan(place.latitude!, place.longitude!, startsAt!).then((found) => live && setRain(found))
    return () => {
      live = false
    }
  }, [check, place.latitude, place.longitude, startsAt])
  if (!check || !rain) return null
  return (
    <div className="surface-soft flex items-center gap-3 text-sm">
      <span className="text-xl" aria-hidden="true">
        {rain.snow ? '🌨️' : '🌧️'}
      </span>
      <span className="min-w-0 flex-1">
        {rain.snow ? 'Snow' : 'Rain'} likely then{rain.chance ? ` (${rain.chance}%)` : ''}, and {place.name} is a patio
        spot.
      </span>
      <button className="secondary !min-h-9 !px-3 text-sm" onClick={onPlanB}>
        Plan B
      </button>
    </div>
  )
}

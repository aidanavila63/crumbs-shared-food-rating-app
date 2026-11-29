'use client'
import { CURRENCIES, money } from '@/lib/currency'
import { useState } from 'react'
import { toast } from 'sonner'
import type { List, Place } from '@/hooks/use-crumbs-data'
import { tripSummary } from '@/lib/goals'
import { placesByDay, tripDays } from '@/lib/trip-days'

/** Turn a list into a trip: a city, dates, a spend total, and a map of just its places. */
export function TripPanel({
  list,
  lists,
  places,
  supabase,
  demo,
  onLists,
  onShowOnMap,
}: {
  list: List
  lists: List[]
  places: Place[]
  supabase: any
  demo: boolean
  onLists: (lists: List[]) => void
  onShowOnMap: (listId: string) => void
}) {
  const isTrip = !!(list.trip_city || list.starts_on || list.ends_on)
  const [editing, setEditing] = useState(false)
  const [city, setCity] = useState(list.trip_city ?? '')
  const [starts, setStarts] = useState(list.starts_on ?? '')
  const [ends, setEnds] = useState(list.ends_on ?? '')
  const [currency, setCurrency] = useState(list.currency ?? '')
  const summary = tripSummary(list, places)

  async function save(changes: Partial<List>) {
    const before = lists
    onLists(lists.map((item) => (item.id === list.id ? { ...item, ...changes } : item)))
    if (demo) return
    const { error } = await supabase.from('lists').update(changes).eq('id', list.id)
    if (error) {
      onLists(before)
      toast.error(error.message)
    }
  }
  const apply = async () => {
    if (starts && ends && ends < starts) return toast.error('The end date is before the start date')
    await save({
      trip_city: city.trim() || null,
      starts_on: starts || null,
      ends_on: ends || null,
      // (only sent when set, so it works before the database has the column)
      ...(currency || list.currency ? { currency: currency || null } : {}),
    })
    setEditing(false)
  }

  if (!isTrip && !editing)
    return (
      <button className="secondary mt-4 w-full" onClick={() => setEditing(true)}>
        ✈️ Turn into a trip
      </button>
    )
  if (editing)
    return (
      <div className="surface-soft mt-4 flex flex-col gap-2">
        <p className="font-semibold">Trip details</p>
        <input aria-label="City or destination" className="field" placeholder="City (Lisbon)" value={city} onChange={(event) => setCity(event.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-muted-foreground">
            From
            <input className="field mt-1" type="date" value={starts} onChange={(event) => setStarts(event.target.value)} />
          </label>
          <label className="text-xs text-muted-foreground">
            To
            <input className="field mt-1" type="date" value={ends} onChange={(event) => setEnds(event.target.value)} />
          </label>
        </div>
        <label className="text-xs text-muted-foreground">
          Money on this trip in
          <select className="field mt-1" value={currency} onChange={(event) => setCurrency(event.target.value)}>
            <option value="">Canadian dollar (CAD)</option>
            {CURRENCIES.filter(([code]) => code !== 'CAD').map(([code, label]) => (
              <option key={code} value={code}>
                {label} ({code})
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button className="primary flex-1" onClick={apply}>
            Save trip
          </button>
          <button className="secondary" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
        {isTrip && (
          <button
            className="text-left text-sm text-destructive"
            onClick={async () => {
              await save({ trip_city: null, starts_on: null, ends_on: null })
              setCity('')
              setStarts('')
              setEnds('')
              setEditing(false)
            }}
          >
            Turn trip mode off
          </button>
        )}
      </div>
    )
  return (
    <div className="surface-soft mt-4 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">✈️ {list.trip_city || 'Trip'}</p>
          <p className="text-sm text-muted-foreground">
            {[list.starts_on && list.ends_on ? `${list.starts_on} → ${list.ends_on}` : list.starts_on ?? list.ends_on, summary.when].filter(Boolean).join(' · ')}
          </p>
        </div>
        <button className="text-sm text-primary" onClick={() => setEditing(true)}>
          Edit
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="surface !p-2">
          <p className="font-serif text-2xl text-primary">{summary.visited}/{summary.total}</p>
          <p className="text-xs text-muted-foreground">places done</p>
        </div>
        <div className="surface !p-2">
          <p className="font-serif text-2xl text-primary">{money(summary.spend, list.currency)}</p>
          <p className="text-xs text-muted-foreground">spent</p>
        </div>
        <div className="surface !p-2">
          <p className="font-serif text-2xl text-primary">{Math.max(summary.total - summary.visited, 0)}</p>
          <p className="text-xs text-muted-foreground">to go</p>
        </div>
      </div>
      <button className="secondary" onClick={() => onShowOnMap(list.id)}>
        🗺 Show on map
      </button>
      <TripByDay list={list} lists={lists} places={places} supabase={supabase} demo={demo} onLists={onLists} />
    </div>
  )
}

const dayName = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

/** #415 (Round 159): the trip day by day. Each place on the list gets a day (or none yet). It's part
 * of the list, so it's in the phone's offline copy with the rest of the group's places. */
function TripByDay({ list, lists, places, supabase, demo, onLists }: {
  list: List
  lists: List[]
  places: Place[]
  supabase: any
  demo: boolean
  onLists: (lists: List[]) => void
}) {
  const days = tripDays(list.starts_on, list.ends_on)
  const rows = list.list_places ?? []
  if (!days.length || !rows.length) return null
  const { byDay, loose } = placesByDay(rows, days)
  async function setDay(placeId: string, day: string | null) {
    const before = lists
    onLists(lists.map((l) => (l.id === list.id ? { ...l, list_places: (l.list_places ?? []).map((r) => (r.place_id === placeId ? { ...r, day } : r)) } : l)))
    if (demo) return
    const { error } = await supabase.from('list_places').update({ day }).eq('list_id', list.id).eq('place_id', placeId)
    if (error) {
      onLists(before)
      toast.error(/day|schema cache/i.test(error.message ?? '') ? 'Days on a trip aren’t switched on yet' : error.message)
    }
  }
  const row = (r: { place_id: string; day?: string | null }) => {
    const place = places.find((p) => p.id === r.place_id)
    if (!place) return null
    return (
      <div key={r.place_id} className="flex items-center gap-2 py-1">
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{place.name}</span>
        <select className="field !min-h-9 !w-auto !py-1 text-sm" aria-label={`Day for ${place.name}`} value={r.day && days.includes(r.day) ? r.day : ''}
          onChange={(event) => setDay(r.place_id, event.target.value || null)}>
          <option value="">No day yet</option>
          {days.map((d, i) => <option key={d} value={d}>Day {i + 1} · {dayName(d)}</option>)}
        </select>
      </div>
    )
  }
  return (
    <div className="mt-2 flex flex-col gap-3">
      <p className="font-semibold">Day by day</p>
      {days.map((d, i) => {
        const list = byDay.get(d) ?? []
        return (
          <div key={d} className="flex flex-col">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">Day {i + 1} · {dayName(d)}</span>
            {list.length ? list.map(row) : <span className="py-1 text-sm text-muted-foreground">Nothing yet</span>}
          </div>
        )
      })}
      {loose.length > 0 && (
        <div className="flex flex-col">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">No day yet</span>
          {loose.map(row)}
        </div>
      )}
    </div>
  )
}

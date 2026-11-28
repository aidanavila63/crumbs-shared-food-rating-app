'use client'
// #360 (Round 137): Winterlicious and Summerlicious. A chip on the place while it's coming up or
// on; owners say they're in (with prices); admins tag from the City's list.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { liciousDates, liciousPrices, liciousShowing, liciousState, type LiciousEvent, type LiciousTag } from '@/lib/licious'
import { torontoToday } from '@/lib/holidays'

type Row = LiciousTag & { licious_events: LiciousEvent }

const DEMO_EVENT: LiciousEvent = { id: 'winterlicious-2027', name: 'Winterlicious', starts_on: '2027-01-29', ends_on: '2027-02-11' }

export function LiciousChip({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [rows, setRows] = useState<Row[]>([])
  useEffect(() => {
    if (demo || !restaurantId) return
    let live = true
    supabase
      .from('licious_restaurants')
      .select('event_id,restaurant_id,lunch,dinner,licious_events(id,name,starts_on,ends_on)')
      .eq('restaurant_id', restaurantId)
      .then(({ data }: any) => live && setRows(data ?? []))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  const today = torontoToday()
  const row = rows.find((r) => r.licious_events && liciousShowing(r.licious_events, today))
  if (!row) return null
  const event = row.licious_events
  const prices = liciousPrices(row)
  return (
    <p className="licious-chip">
      <strong>🍽️ {event.name}</strong> · {liciousState(event, today)}, {liciousDates(event)}
      {prices ? ` · ${prices}` : ''}
    </p>
  )
}

export function OwnerLicious({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [events, setEvents] = useState<LiciousEvent[]>(demo ? [DEMO_EVENT] : [])
  const [mine, setMine] = useState<Map<string, LiciousTag>>(new Map())
  useEffect(() => {
    if (demo) return
    let live = true
    const today = torontoToday()
    Promise.all([
      supabase.from('licious_events').select('*').gte('ends_on', today).order('starts_on'),
      supabase.from('licious_restaurants').select('*').eq('restaurant_id', restaurantId),
    ]).then(([e, t]: any[]) => {
      if (!live) return
      setEvents(e.data ?? [])
      setMine(new Map((t.data ?? []).map((row: LiciousTag) => [row.event_id, row])))
    })
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  async function save(event: LiciousEvent, tag: LiciousTag | null) {
    setMine((m) => {
      const next = new Map(m)
      if (tag) next.set(event.id, tag)
      else next.delete(event.id)
      return next
    })
    if (demo) return
    const { error } = tag
      ? await supabase.from('licious_restaurants').upsert(tag)
      : await supabase.from('licious_restaurants').delete().eq('event_id', event.id).eq('restaurant_id', restaurantId)
    if (error) toast.error(error.message)
  }
  if (!events.length)
    return <p className="os-note">The next Winterlicious or Summerlicious shows here once the City sets the dates.</p>
  return (
    <div className="flex flex-col gap-3">
      <p className="os-note">
        Taking part? Say so here and it shows on your page from 3 weeks before, with your prices. The City&apos;s own
        registration is separate.
      </p>
      {events.map((event) => {
        const tag = mine.get(event.id) ?? null
        const price = (key: 'lunch' | 'dinner', value: string) =>
          tag && save(event, { ...tag, [key]: value ? Math.min(300, Math.max(10, Number(value))) : null })
        return (
          <div key={event.id} className="surface-soft flex flex-col gap-2 text-sm">
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={!!tag}
                onChange={(e) =>
                  save(event, e.target.checked ? { event_id: event.id, restaurant_id: restaurantId, lunch: null, dinner: null } : null)
                }
              />
              {event.name} {event.starts_on.slice(0, 4)} · {liciousDates(event)}
            </label>
            {tag && (
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-xs">
                  Lunch price ($)
                  <input className="field" inputMode="numeric" defaultValue={tag.lunch ?? ''} onBlur={(e) => price('lunch', e.target.value)} />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  Dinner price ($)
                  <input className="field" inputMode="numeric" defaultValue={tag.dinner ?? ''} onBlur={(e) => price('dinner', e.target.value)} />
                </label>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function AdminLicious({ supabase, demo }: { supabase: any; demo: boolean }) {
  const [events, setEvents] = useState<LiciousEvent[]>(demo ? [DEMO_EVENT] : [])
  const [event, setEvent] = useState('')
  const [names, setNames] = useState('')
  const [missing, setMissing] = useState<string[]>([])
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [kind, setKind] = useState<'winter' | 'summer'>('summer')
  useEffect(() => {
    if (demo) return
    supabase
      .from('licious_events')
      .select('*')
      .order('starts_on', { ascending: false })
      .then(({ data }: any) => setEvents(data ?? []))
  }, [demo, supabase])
  const chosen = event || events[0]?.id || ''
  async function tag() {
    const list = names.split(/\n/).map((n) => n.trim()).filter(Boolean)
    if (!chosen || !list.length) return toast('Paste the names, one a line')
    if (demo) return toast('Needs the real database')
    const { data, error } = await supabase.rpc('admin_tag_licious', { event: chosen, names: list })
    if (error) return toast.error(error.message)
    toast.success(`Tagged ${data.tagged} of ${list.length}`)
    setMissing(data.missing ?? [])
    setNames('')
  }
  async function add() {
    if (!start || !end) return toast('Add both dates')
    const row = { id: `${kind}licious-${start.slice(0, 4)}`, name: kind === 'winter' ? 'Winterlicious' : 'Summerlicious', starts_on: start, ends_on: end }
    if (!demo) {
      const { error } = await supabase.from('licious_events').upsert(row)
      if (error) return toast.error(error.message)
    }
    setEvents((xs) => [row, ...xs.filter((x) => x.id !== row.id)])
    setEvent(row.id)
    toast.success(`${row.name} ${start.slice(0, 4)} saved`)
  }
  return (
    <section className="surface flex flex-col gap-3">
      <h3 className="font-serif text-xl font-bold">Winterlicious and Summerlicious</h3>
      {/* Round 153: two clear steps, each field on its own line with its label above it */}
      <h4 className="m-0 text-sm font-bold">1. Dates</h4>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Event
        <select className="field" value={kind} onChange={(e) => setKind(e.target.value as 'winter' | 'summer')}>
          <option value="winter">Winterlicious</option>
          <option value="summer">Summerlicious</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
          Starts
          <input className="field min-w-0" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
          Ends
          <input className="field min-w-0" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      <button className="secondary" onClick={add}>
        Save dates
      </button>
      {events.length > 0 && (
        <>
          <h4 className="m-0 mt-2 text-sm font-bold">2. Tag the restaurants</h4>
          <select className="field" value={chosen} onChange={(e) => setEvent(e.target.value)} aria-label="Which event">
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} {e.starts_on.slice(0, 4)} · {liciousDates(e)}
              </option>
            ))}
          </select>
          <textarea
            className="field min-h-28"
            placeholder="Paste restaurant names from toronto.ca, one a line"
            value={names}
            onChange={(e) => setNames(e.target.value)}
          />
          <button className="primary" onClick={tag}>
            Tag them
          </button>
        </>
      )}
      {missing.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Not on Crumbs under that name ({missing.length}): {missing.slice(0, 30).join(', ')}
          {missing.length > 30 ? '…' : ''}
        </p>
      )}
    </section>
  )
}

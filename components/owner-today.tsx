'use client'
// Round 155 owner tools:
// - OwnerToday, on the overview: #398 "Patio open today" and "Closed today" switches, and #400 the
//   holiday check (Round 94 asked this on the Hours page only; now it's where owners look first).
// - OwnerLinks: #401 Order online and #396 / #411 the waitlist the restaurant already uses.
// - OwnerGallery: #403 the restaurant's own photos in the owner's order; the first is the cover.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, CalendarDays, Plus, Sun, Trash2, X } from 'lucide-react'
import { haptic } from '@/lib/motion'
import { askConfirm } from '@/lib/ask'
import { coveredBySpecialHours, holidaysAhead, torontoToday } from '@/lib/holidays'
import type { Hours } from '@/lib/place-info'
import { refreshPublicPages } from '@/lib/refresh-public'
import { ORDER_KINDS, WAITLIST_KINDS, cleanLink, readNow, type OrderKind, type PlaceLinks, type WaitlistKind } from '@/lib/restaurant-now'
import { OsField, OsGroup, OsRow, OsSwitch } from './owner-ui'
import { PhotoButton } from './photo-button'
import { ThumbImg } from './thumb-img'
import { holidayWaved, waveHoliday } from './owner-extras'

const notOn = (error: any, what: string) =>
  /schema cache|PGRST202|does not exist/i.test(error?.message ?? '') ? `${what} isn’t switched on yet` : error?.message || 'Could not save that'

const dayName = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })

export function OwnerToday({
  restaurantId,
  hours,
  utc,
  supabase,
  demo,
  onChanged,
  goHours,
}: {
  restaurantId: string
  hours: Hours | null
  utc: number
  supabase: any
  demo: boolean
  onChanged: () => void
  goHours: () => void
}) {
  const today = torontoToday()
  const [patio, setPatio] = useState<boolean | null>(demo ? false : null)
  const [busy, setBusy] = useState(false)
  const [waved, setWaved] = useState<string[]>([])
  const closedToday = !!hours?.until && hours.until === today && (hours.from ?? today) === today && !(hours.periods?.length)
  const [closed, setClosed] = useState(closedToday)
  useEffect(() => {
    if (demo) return
    let live = true
    Promise.resolve(supabase.rpc('restaurant_now', { target: restaurantId }))
      .then(({ data }: any) => live && setPatio(readNow(data).patio))
      .catch(() => live && setPatio(false))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])
  // the next holiday in two weeks with no special hours yet (and not waved off on this phone)
  const holiday = (hours?.until && hours.until >= today ? [] : holidaysAhead(today)).find(
    (h) => !coveredBySpecialHours(hours, h.date, today) && !waved.includes(h.date) && !holidayWaved(restaurantId, h.date),
  )

  async function switchPatio(on: boolean) {
    haptic('select')
    setPatio(on)
    if (demo) return
    const { error } = await supabase.rpc('owner_set_patio', { target: restaurantId, open_: on })
    if (error) {
      setPatio(!on)
      return toast.error(notOn(error, 'The patio switch'))
    }
    refreshPublicPages('restaurant')
    toast.success(on ? 'Your page says the patio is open today' : 'Patio switch off')
  }

  async function setDay(day: string, closedDay: boolean) {
    if (demo) return toast('Not available in demo mode')
    setBusy(true)
    try {
      if (closedDay) {
        const { error } = await supabase.rpc('set_seasonal_hours', { target: restaurantId, hours: { utc, periods: [] }, last_day: day, first_day: day })
        if (error) throw error
      } else {
        const { error } = await supabase.rpc('end_seasonal_hours', { target: restaurantId })
        if (error) throw error
      }
      haptic('success')
      onChanged()
      refreshPublicPages('restaurant')
      return true
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function switchClosed(on: boolean) {
    // special hours are one set at a time: closing today replaces any others
    if (on && hours?.until && hours.until >= today && !closedToday) {
      const ok = await askConfirm('Close today?', { body: 'This replaces the special hours you have set.', confirm: 'Close today' })
      if (!ok) return
    }
    if (await setDay(today, on)) {
      setClosed(on)
      toast.success(on ? 'Your page says closed today' : 'Back to your usual hours')
    }
  }

  return (
    <OsGroup label="Today">
      <div className="os-row !cursor-default">
        <span className="os-icon"><Sun size={19} /></span>
        <span className="os-text">
          <span className="os-title">Patio open today</span>
          <span className="os-sub">Shows on your page until midnight</span>
        </span>
        <OsSwitch on={!!patio} disabled={patio === null} onChange={(on) => switchPatio(on)} label="Patio open today" />
      </div>
      <div className="os-row !cursor-default">
        <span className="os-icon"><X size={19} /></span>
        <span className="os-text">
          <span className="os-title">Closed today</span>
          <span className="os-sub">Your hours say closed until tomorrow</span>
        </span>
        <OsSwitch on={closed} disabled={busy} onChange={(on) => switchClosed(on)} label="Closed today" />
      </div>
      {holiday && (
        <div className="os-row !cursor-default flex-wrap">
          <span className="os-icon"><CalendarDays size={19} /></span>
          <span className="os-text">
            <span className="os-title">Open on {holiday.name}?</span>
            <span className="os-sub">{dayName(holiday.date)}</span>
          </span>
          <span className="flex w-full flex-wrap gap-2 pl-10 pt-1">
            <button
              type="button"
              className="os-pill-btn"
              disabled={busy}
              onClick={async () => {
                if (await setDay(holiday.date, true)) toast.success(`Closed on ${holiday.name}`)
              }}
            >
              Closed
            </button>
            <button
              type="button"
              className="os-pill-btn"
              onClick={() => {
                waveHoliday(restaurantId, holiday.date)
                setWaved([...waved, holiday.date])
                toast.success('Usual hours that day')
              }}
            >
              Usual hours
            </button>
            <button type="button" className="os-pill-btn" onClick={goHours}>
              Different hours
            </button>
          </span>
        </div>
      )}
    </OsGroup>
  )
}

type OrderRow = { kind: OrderKind; url: string }

export function OwnerLinks({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [loaded, setLoaded] = useState(demo)
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [waitKind, setWaitKind] = useState<WaitlistKind | ''>('')
  const [waitUrl, setWaitUrl] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (demo) return
    let live = true
    Promise.resolve(supabase.rpc('restaurant_now', { target: restaurantId }))
      .then(({ data }: any) => {
        if (!live) return
        const links: PlaceLinks | null = readNow(data).links
        setOrders(links?.order ?? [])
        setWaitKind(links?.waitlist?.kind ?? '')
        setWaitUrl(links?.waitlist?.url ?? '')
        setLoaded(true)
      })
      .catch(() => live && setLoaded(true))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])

  async function save() {
    const cleanOrders: OrderRow[] = []
    for (const o of orders) {
      if (!o.url.trim()) continue
      const url = cleanLink(o.url)
      if (!url) return toast.error('Check the ordering links: they need to be web addresses')
      cleanOrders.push({ kind: o.kind, url })
    }
    let waitlist: { kind: WaitlistKind; url: string } | null = null
    if (waitKind && waitUrl.trim()) {
      const url = cleanLink(waitUrl)
      if (!url) return toast.error('Check the waitlist link: it needs to be a web address')
      waitlist = { kind: waitKind, url }
    }
    if (demo) return toast('Not available in demo mode')
    setBusy(true)
    try {
      const { error } = await supabase.rpc('owner_set_links', { target: restaurantId, order_links: cleanOrders, waitlist })
      if (error) throw error
      setOrders(cleanOrders)
      if (waitlist) setWaitUrl(waitlist.url)
      haptic('success')
      refreshPublicPages('restaurant')
      toast.success('Saved. The buttons show on your page')
    } catch (error: any) {
      toast.error(notOn(error, 'Ordering and waitlist links'))
    } finally {
      setBusy(false)
    }
  }

  if (!loaded) return null
  return (
    <div className="flex flex-col gap-5">
      <OsGroup label="Your waitlist" note="People join the waitlist you already use. Crumbs doesn’t run one of its own.">
        <div className="flex flex-col gap-3 py-3">
          <OsField label="Which one">
            <select className="field" value={waitKind} onChange={(e) => setWaitKind(e.target.value as WaitlistKind | '')}>
              <option value="">None</option>
              {WAITLIST_KINDS.map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </OsField>
          {waitKind && (
            <OsField label="Its link for guests">
              <input className="field" type="url" inputMode="url" placeholder="https://…" maxLength={300} value={waitUrl} onChange={(e) => setWaitUrl(e.target.value)} />
            </OsField>
          )}
        </div>
      </OsGroup>
      <OsGroup label="Order online" note="Up to 5. Each shows as a button on your page.">
        {orders.map((o, i) => (
          <div key={i} className="flex flex-col gap-2 border-b border-[var(--os-line)] py-3 last:border-0">
            <div className="flex items-center gap-2">
              <select className="field min-w-0 flex-1" aria-label="Where" value={o.kind} onChange={(e) => setOrders(orders.map((x, k) => (k === i ? { ...x, kind: e.target.value as OrderKind } : x)))}>
                {ORDER_KINDS.map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
              <button type="button" className="icon-btn" aria-label="Remove this link" onClick={() => setOrders(orders.filter((_, k) => k !== i))}>
                <Trash2 size={16} />
              </button>
            </div>
            <input className="field" type="url" inputMode="url" aria-label="Link" placeholder="https://…" maxLength={300} value={o.url} onChange={(e) => setOrders(orders.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))} />
          </div>
        ))}
        {orders.length < 5 && (
          <button type="button" className="os-link" onClick={() => setOrders([...orders, { kind: orders.length ? 'doordash' : 'ubereats', url: '' }])}>
            <Plus size={17} />Add an ordering link
          </button>
        )}
      </OsGroup>
      <button type="button" className="primary" disabled={busy} onClick={save}>
        Save links
      </button>
    </div>
  )
}

export function OwnerGallery({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [paths, setPaths] = useState<string[] | null>(demo ? [] : null)
  useEffect(() => {
    if (demo) return
    let live = true
    Promise.resolve(supabase.rpc('restaurant_now', { target: restaurantId }))
      .then(({ data }: any) => live && setPaths(readNow(data).gallery))
      .catch(() => live && setPaths([]))
    return () => {
      live = false
    }
  }, [demo, supabase, restaurantId])

  async function save(next: string[], message: string) {
    const before = paths
    setPaths(next)
    if (demo) return true
    const { error } = await supabase.rpc('owner_set_gallery', { target: restaurantId, paths: next })
    if (error) {
      setPaths(before)
      toast.error(notOn(error, 'Your photos'))
      return false
    }
    haptic('success')
    refreshPublicPages('restaurant')
    toast.success(message)
    return true
  }
  const move = (i: number, by: -1 | 1) => {
    if (!paths) return
    const next = [...paths]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    save(next, i + by === 0 || i === 0 ? 'New cover photo' : 'Moved')
  }

  if (!paths) return null
  return (
    <div className="flex flex-col gap-5">
      <OsGroup label="Your photos" note="The first one is the big photo at the top of your page. Up to 8.">
        {paths.length === 0 && <p className="os-note !mt-0 py-2">No photos yet.</p>}
        {paths.map((path, i) => (
          <div key={path} className="flex items-center gap-3 border-b border-[var(--os-line)] py-2 last:border-0">
            <ThumbImg path={path} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />
            <span className="os-text">
              <span className="os-title">{i === 0 ? 'Cover photo' : `Photo ${i + 1}`}</span>
            </span>
            <span className="ml-auto flex items-center gap-1">
              <button type="button" className="icon-btn" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
              <button type="button" className="icon-btn" aria-label="Move down" disabled={i === paths.length - 1} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
              <button type="button" className="icon-btn" aria-label="Remove this photo" onClick={() => save(paths.filter((p) => p !== path), 'Removed')}><Trash2 size={15} /></button>
            </span>
          </div>
        ))}
      </OsGroup>
      {paths.length < 8 && (
        <PhotoButton
          label={paths.length ? 'Add a photo' : 'Add your cover photo'}
          folder={restaurantId}
          supabase={supabase}
          demo={demo}
          aspect={4 / 3}
          onChange={async (path) => (path ? save([...paths, path], paths.length ? 'Photo added' : 'Cover photo added') : true)}
        />
      )}
      <OsRow title="Members’ photos" sub="Still show on your page, after yours" right={null} />
    </div>
  )
}

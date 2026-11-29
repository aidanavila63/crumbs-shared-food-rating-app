'use client'
// Owner tools on "Your restaurants": #153–#155 posts (news, weekly specials, limited-time items,
// closures and holiday hours), #211 insights from all of Crumbs (totals only), #212 a "Find us on
// Crumbs" poster with a QR code that adds the restaurant to the scanner's group.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CalendarDays, Download, Hourglass, Megaphone, Mic, Trash2, X as XIcon, Ban } from 'lucide-react'
import { OsGroup, OsRow } from './owner-ui'
import { DAY_SHORT, datesText, daysText, type PostKind, type RestaurantPost } from '@/lib/posts'
import { haptic } from '@/lib/motion'
import { notifyMates } from '@/lib/push'
import { hoursToText, parseHoursText } from '@/lib/hours-text'
import { specialHoursNote, type Hours } from '@/lib/place-info'
import { coveredBySpecialHours, holidaysAhead, torontoToday } from '@/lib/holidays'
import { siteOrigin } from '@/lib/site'

// Round 153: rows to pick from (they ran off the side as a row of chips)
const KINDS: { id: PostKind; label: string; hint: string; sub: string; icon: React.ReactNode }[] = [
  { id: 'special', label: 'Weekly special', sub: 'On the days you pick, every week', hint: 'e.g. Half-price wings, Tue & Thu', icon: <CalendarDays size={19} /> },
  { id: 'limited', label: 'Limited time', sub: 'A dish or deal between two dates', hint: 'e.g. Pumpkin ramen until Nov 30', icon: <Hourglass size={19} /> },
  { id: 'closure', label: 'Closed or holiday hours', sub: 'Days you’re closed or open different hours', hint: 'e.g. Closed Dec 24–26', icon: <Ban size={19} /> },
  { id: 'news', label: 'News', sub: 'Anything else worth knowing', hint: 'e.g. New patio is open', icon: <Megaphone size={19} /> },
  // #383 (Round 146)
  { id: 'event', label: 'Event', sub: 'A night people can plan around', hint: 'e.g. Live jazz, trivia night, a tasting', icon: <Mic size={19} /> },
]

export function OwnerPosts({
  restaurantId,
  supabase,
  demo,
}: {
  restaurantId: string
  supabase: any
  demo: boolean
}) {
  const [posts, setPosts] = useState<RestaurantPost[]>([])
  const [kind, setKind] = useState<PostKind | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [days, setDays] = useState<number[]>([])
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [when, setWhen] = useState('')
  // #406 (Round 158): how many groups made a plan from each event (a count, never who)
  const [interest, setInterest] = useState<Record<string, number>>({})
  useEffect(() => {
    if (demo) return
    let live = true
    supabase.rpc('owner_event_interest', { target: restaurantId }).then(({ data, error }: any) => live && !error && data && setInterest(data))
    return () => {
      live = false
    }
  }, [demo, restaurantId, supabase])
  useEffect(() => {
    if (demo) return
    let cancelled = false
    supabase
      .from('restaurant_posts')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .then(({ data }: any) => !cancelled && setPosts(data ?? []))
    return () => {
      cancelled = true
    }
  }, [demo, restaurantId, supabase])

  async function save() {
    if (!kind || !title.trim()) return toast('Add a title')
    if ((kind === 'limited' || kind === 'closure') && !start && !end) return toast('Add the dates')
    if (kind === 'event' && !when) return toast('Add the date and time')
    const row = {
      restaurant_id: restaurantId,
      kind,
      title: title.trim().slice(0, 80),
      body: body.trim().slice(0, 400) || null,
      weekdays: kind === 'special' && days.length ? days : null,
      starts_on: kind === 'event' ? null : start || null,
      ends_on: kind === 'event' ? null : end || (kind === 'closure' ? start || null : null),
      event_at: kind === 'event' ? new Date(when).toISOString() : null,
    }
    let saved: RestaurantPost = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      ...row,
    }
    if (!demo) {
      const { data, error } = await supabase
        .from('restaurant_posts')
        .insert(row)
        .select('*')
        .single()
      if (error) return toast.error(error.message)
      saved = data
    }
    haptic('success')
    toast.success('Posted. Everyone who saves your restaurant sees it')
    // #354 (Round 136): specials and limited-time items also send one notification to savers
    if (!demo && (kind === 'special' || kind === 'limited' || kind === 'event')) notifyMates({ type: 'restaurant_post', post: saved.id })
    setPosts((all) => [saved, ...all])
    setKind(null)
    setTitle('')
    setBody('')
    setDays([])
    setStart('')
    setEnd('')
  }
  async function remove(p: RestaurantPost) {
    setPosts((all) => all.filter((x) => x.id !== p.id))
    if (!demo) await supabase.from('restaurant_posts').delete().eq('id', p.id)
  }

  const picked = KINDS.find((k) => k.id === kind)
  const shown = posts.filter((p) => p.kind !== 'photo_request')
  return (
    <section className="flex flex-col gap-5">
      <h3 className="font-serif text-xl font-bold">Specials & news</h3>
      {!kind && (
        <OsGroup label="Post something" note="It shows on your page and table menu, and people who saved you see it.">
          {KINDS.map((k) => (
            <OsRow key={k.id} icon={k.icon} title={k.label} sub={k.sub} onClick={() => setKind(k.id)} />
          ))}
        </OsGroup>
      )}
      {kind && picked && (
        <div className="rise-panel flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="m-0 flex items-center gap-2 text-base font-bold">
              {picked.icon} {picked.label}
            </h4>
            <button type="button" className="icon-btn" aria-label="Cancel" onClick={() => setKind(null)}>
              <XIcon size={16} />
            </button>
          </div>
          <input
            className="field"
            placeholder={picked.hint}
            maxLength={80}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <input
            className="field"
            placeholder={
              kind === 'closure'
                ? 'Special hours instead? (e.g. Open 12–4, optional)'
                : 'Details (optional)'
            }
            maxLength={400}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
          {kind === 'special' && (
            <div className="flex flex-wrap gap-2" aria-label="Which days">
              {DAY_SHORT.map((d, i) => (
                <button
                  key={d}
                  aria-pressed={days.includes(i)}
                  className={`chip chip-sm ${days.includes(i) ? 'chip-active' : ''}`}
                  onClick={() =>
                    setDays((all) => (all.includes(i) ? all.filter((x) => x !== i) : [...all, i]))
                  }
                >
                  {d}
                </button>
              ))}
            </div>
          )}
          {kind === 'event' && (
            <label className="flex min-w-0 flex-col gap-1 text-xs">
              When
              <input className="field" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </label>
          )}
          {kind !== 'special' && kind !== 'event' && (
            <div className="flex flex-col gap-2">
              <label className="flex min-w-0 flex-col gap-1 text-xs">
                From
                <input
                  className="field"
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs">
                {kind === 'news' ? 'Show until (optional)' : 'Until'}
                <input
                  className="field"
                  type="date"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </label>
            </div>
          )}
          <button className="primary" onClick={save}>
            Post it
          </button>
        </div>
      )}
      <h4 className="os-label m-0">Posted</h4>
      {shown.length === 0 && <p className="os-note !mt-0">Nothing posted yet.</p>}
      {shown.map((p) => (
        <div key={p.id} className="surface-soft flex items-start justify-between gap-2 text-sm">
          <span className="min-w-0">
            <strong>{p.title}</strong>
            {p.body ? `: ${p.body}` : ''}
            <span className="block text-xs text-muted-foreground">
              {KINDS.find((k) => k.id === p.kind)?.label}
              {p.kind === 'special' ? ` · ${daysText(p.weekdays)}` : ''}
              {p.starts_on || p.ends_on ? ` · ${datesText(p.starts_on, p.ends_on)}` : ''}
              {p.event_at ? ` · ${new Date(p.event_at).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : ''}
            </span>
            {p.kind === 'event' && interest[p.id] > 0 && (
              <span className="mt-1 block text-xs font-semibold text-[#1E6B3C]">
                {interest[p.id]} group{interest[p.id] === 1 ? '' : 's'} planning to go
              </span>
            )}
          </span>
          <button
            aria-label={`Delete ${p.title}`}
            className="icon-btn shrink-0"
            onClick={() => remove(p)}
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </section>
  )
}

type OwnerStats = {
  saved: number
  want_to_try: number
  been: number
  visits: number
  by_month: { month: string; visits: number }[] | null
  per_head_by_quarter: { quarter: string; per_head: number }[]
  rating: number | null
  ratings: number
  top_dishes: { name: string; confirms: number }[]
}
const DEMO_STATS: OwnerStats = {
  saved: 14,
  want_to_try: 6,
  been: 8,
  visits: 31,
  by_month: [
    { month: '2026-06', visits: 3 },
    { month: '2026-07', visits: 5 },
    { month: '2026-08', visits: 4 },
    { month: '2026-09', visits: 8 },
    { month: '2026-10', visits: 11 },
  ],
  per_head_by_quarter: [
    { quarter: '2026-Q2', per_head: 22 },
    { quarter: '2026-Q3', per_head: 24 },
  ],
  rating: 4.4,
  ratings: 17,
  top_dishes: [
    { name: 'Tonkotsu Ramen', confirms: 9 },
    { name: 'Pork gyoza', confirms: 6 },
  ],
}

/** #211 Totals from everyone on Crumbs (never which groups). */
export function OwnerInsights({
  restaurantId,
  supabase,
  demo,
}: {
  restaurantId: string
  supabase: any
  demo: boolean
}) {
  const [s, setS] = useState<OwnerStats | null>(demo ? DEMO_STATS : null)
  useEffect(() => {
    if (demo) return
    let cancelled = false
    supabase
      .rpc('owner_insights', { target: restaurantId })
      .then(({ data }: any) => !cancelled && data && setS(data))
    return () => {
      cancelled = true
    }
  }, [demo, restaurantId, supabase])
  if (!s) return null
  const max = Math.max(1, ...(s.by_month ?? []).map((m) => m.visits))
  return (
    <section className="surface flex flex-col gap-3">
      <h3 className="font-serif text-xl font-bold">How you’re doing on Crumbs</h3>
      <div className="grid grid-cols-3 gap-2 text-center">
        {(
          [
            [s.saved, 'saved you'],
            [s.want_to_try, 'want to try'],
            [s.visits, 'visits'],
          ] as const
        ).map(([n, label]) => (
          <div key={label} className="surface-soft !p-2">
            <p className="font-serif text-2xl text-primary">{n}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      {s.rating !== null && (
        <p className="text-sm">
          Average rating <strong>{s.rating}★</strong> from {s.ratings} ratings
        </p>
      )}
      {s.by_month?.length ? (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold text-muted-foreground">Visits by month</p>
          <div className="owner-bars" role="img" aria-label="Visits by month">
            {s.by_month.map((m) => (
              <span key={m.month} className="owner-bar-col">
                <span className="owner-bar" style={{ height: `${(m.visits / max) * 100}%` }} />
                <span className="text-[0.65rem] text-muted-foreground">
                  {new Date(`${m.month}-15`).toLocaleDateString(undefined, { month: 'short' })}
                </span>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Monthly visits show once 5+ are logged.</p>
      )}
      {s.per_head_by_quarter.length > 0 && (
        <p className="text-sm">
          About a person:{' '}
          {s.per_head_by_quarter
            .map((q) => `${q.quarter.replace('-', ' ')} $${q.per_head}`)
            .join(' → ')}
        </p>
      )}
      {s.top_dishes.length > 0 && (
        <p className="text-sm">
          Most confirmed dishes: {s.top_dishes.map((d) => `${d.name} (${d.confirms})`).join(', ')}
        </p>
      )}
      <p className="text-xs text-muted-foreground">Totals from everyone on Crumbs, never who.</p>
    </section>
  )
}

/** #212 "Find us on Crumbs" poster: a QR code that adds your restaurant to the scanner's group.
 *  Brand look: cookie-cream page, the Crumbs wordmark, Fredoka lettering, the Crumbs QR (plum dots, cookie + crumbs). */
/** Draws a printable A-size poster (brand look) with a QR code and downloads it as a PNG. */
export async function downloadPoster(o: {
  link: string
  name: string
  title: string
  line1: string
  line2: string
  qrLabel: string
  file: string
}) {
  const [{ brandQrSvg, svgDataUrl }, { wordmarkSvg }] = await Promise.all([
    import('@/lib/brand-qr'),
    import('./wordmark'),
  ])
  const load = (src: string) =>
    new Promise<HTMLImageElement>((ok, bad) => {
      const img = new Image()
      img.onload = () => ok(img)
      img.onerror = bad
      img.src = src
    })
  const fam =
    getComputedStyle(document.body).getPropertyValue('--font-fredoka').trim() ||
    'Fredoka, system-ui, sans-serif'
  const [qr, word] = await Promise.all([
    brandQrSvg(o.link, { size: 1000, label: o.qrLabel }).then((svg) => load(svgDataUrl(svg))),
    load(svgDataUrl(wordmarkSvg())),
    ...['400', '500', '600'].map((w) => document.fonts.load(`${w} 48px ${fam}`).catch(() => [])),
  ])
  const W = 1240
  const H = 1754
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#FBF4E8'
  ctx.fillRect(0, 0, W, H)
  // wordmark leads
  const ww = 600
  const wh = ww / (word.naturalWidth / word.naturalHeight || 4.87)
  ctx.drawImage(word, (W - ww) / 2, 110, ww, wh)
  const line = (text: string, weight: number, px: number, y: number, color: string, maxW = 1080) => {
    let size = px
    ctx.font = `${weight} ${size}px ${fam}`
    while (ctx.measureText(text).width > maxW && size > 28) {
      size -= 2
      ctx.font = `${weight} ${size}px ${fam}`
    }
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(text, W / 2, y)
  }
  line(o.name.slice(0, 40), 600, 92, 110 + wh + 150, '#1C2A23')
  line(o.title, 500, 50, 110 + wh + 228, '#7B2D5B')
  const q = 860
  const qy = 110 + wh + 290
  ctx.drawImage(qr, (W - q) / 2, qy, q, q)
  line(o.line1, 500, 54, qy + q + 110, '#1C2A23')
  line(o.line2, 400, 40, qy + q + 175, '#5F6E65')
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = `${o.name.replace(/[^\w -]/g, '').trim() || 'crumbs'}-${o.file}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export function OwnerPoster({ restaurantId, name }: { restaurantId: string; name: string }) {
  const [busy, setBusy] = useState(false)
  async function make() {
    setBusy(true)
    try {
      await downloadPoster({
        link: `${siteOrigin()}/?add=${restaurantId}`,
        name,
        title: 'Find us on Crumbs',
        line1: 'Scan to save us to your group,',
        line2: 'rate your favourite dishes and see our specials.',
        qrLabel: `QR code that adds ${name} on Crumbs`,
        file: 'poster',
      })
      haptic('success')
    } catch {
      toast.error('Could not make the poster')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">“Find us on Crumbs” poster</h3>
      <p className="text-sm text-muted-foreground">
        A printable poster with a QR code. Scanning it opens Crumbs and adds {name} to that person’s
        group.
      </p>
      <button
        className="secondary flex items-center justify-center gap-2"
        disabled={busy}
        onClick={make}
      >
        <Download size={16} /> {busy ? 'Making it…' : 'Download poster'}
      </button>
    </section>
  )
}

/** Part three: the owner decides whether a "Book a table" button shows (and where it goes). */
export function OwnerBooking({ restaurantId, supabase, demo }: { restaurantId: string; supabase: any; demo: boolean }) {
  const [state, setState] = useState<{ url: string | null; enabled: boolean } | null>(
    demo ? { url: null, enabled: false } : null,
  )
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (demo) return
    let live = true
    Promise.resolve(supabase.rpc('owner_reservation', { target: restaurantId }))
      .then(({ data }: any) => {
        if (!live) return
        const url = typeof data?.url === 'string' ? data.url : null
        setState({ url, enabled: !!data?.enabled })
        setLink(url ?? '')
      })
      .catch(() => live && setState({ url: null, enabled: false }))
    return () => {
      live = false
    }
  }, [supabase, restaurantId, demo])

  async function save(on: boolean) {
    if (demo) return toast('Not available in demo mode')
    setBusy(true)
    try {
      const clean = link.trim()
      const { error } = await supabase.rpc('owner_set_reservation', { target: restaurantId, link: clean || null, on_: on })
      if (error) throw error
      setState({ url: clean || state?.url || null, enabled: on })
      haptic('success')
      toast.success(on ? 'Booking button is on' : 'Booking button is off')
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    } finally {
      setBusy(false)
    }
  }

  if (!state) return null
  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Book a table</h3>
      <p className="text-xs text-muted-foreground">
        {state.enabled
          ? 'A “Book a table” button shows on your Crumbs page.'
          : 'No booking button shows on your Crumbs page. It only appears if you switch it on.'}
      </p>
      <input
        className="field"
        type="url"
        inputMode="url"
        placeholder="https://… (OpenTable, Resy, Tock, your own page)"
        maxLength={300}
        value={link}
        onChange={(event) => setLink(event.target.value)}
      />
      <div className="flex gap-2">
        {state.enabled ? (
          <>
            <button className="secondary flex-1" disabled={busy} onClick={() => save(false)}>
              Turn off
            </button>
            {link.trim() !== (state.url ?? '') && (
              <button className="primary flex-1" disabled={busy} onClick={() => save(true)}>
                Save link
              </button>
            )}
          </>
        ) : (
          <button className="primary flex-1" disabled={busy || !link.trim()} onClick={() => save(true)}>
            Show booking button
          </button>
        )}
      </div>
    </section>
  )
}

/** Part three: special (seasonal / holiday) hours with a last day; the usual hours come back after it. */
export function OwnerSpecialHours({
  restaurantId,
  hours,
  utc,
  supabase,
  demo,
  onChanged,
}: {
  restaurantId: string
  hours: Hours | null
  utc: number
  supabase: any
  demo: boolean
  onChanged: () => void
}) {
  const note = specialHoursNote(hours)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [closed, setClosed] = useState(false)
  const [last, setLast] = useState('')
  const [first, setFirst] = useState('')
  const [busy, setBusy] = useState(false)
  const parsed = closed ? { utc, periods: [] } : parseHoursText(text, utc)
  const today = torontoToday()
  // O4 (Round 94): the next holiday within two weeks that isn't covered yet (and not waved off)
  const [waved, setWaved] = useState<string[]>([])
  // (only one set of special hours at a time, so not while others are set)
  const holiday = (hours?.until && hours.until >= today ? [] : holidaysAhead(today)).find(
    (h) => !coveredBySpecialHours(hours, h.date, today) && !waved.includes(h.date) && !holidayWaved(restaurantId, h.date),
  )

  async function setDay(day: string, periods: Hours['periods'] | null) {
    if (demo) return toast('Not available in demo mode')
    setBusy(true)
    try {
      const { error } = await supabase.rpc('set_seasonal_hours', {
        target: restaurantId,
        hours: { utc, periods: periods ?? [] },
        last_day: day,
        first_day: day,
      })
      if (error) throw error
      haptic('success')
      toast.success('Saved. Your page shows it')
      onChanged()
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (demo) return toast('Not available in demo mode')
    if (!parsed) return toast('Type the hours, or tick “Closed the whole time”')
    if (!last) return toast('Pick the last day')
    setBusy(true)
    try {
      const { error } = await supabase.rpc('set_seasonal_hours', {
        target: restaurantId,
        hours: parsed,
        last_day: last,
        ...(first && first > today ? { first_day: first } : {}),
      })
      if (error) throw error
      haptic('success')
      toast.success('Special hours are on')
      setOpen(false)
      onChanged()
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    } finally {
      setBusy(false)
    }
  }
  async function end() {
    if (demo) return toast('Not available in demo mode')
    setBusy(true)
    try {
      const { error } = await supabase.rpc('end_seasonal_hours', { target: restaurantId })
      if (error) throw error
      toast.success('Back to your usual hours')
      onChanged()
    } catch (error: any) {
      toast.error(error?.message || 'Could not save that')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="surface flex flex-col gap-2">
      <h3 className="font-serif text-xl font-bold">Special hours</h3>
      {holiday && !open && (
        <div className="surface-soft flex flex-col gap-2 text-sm">
          <p>
            🗓 <strong>{holiday.name}</strong> is{' '}
            {new Date(`${holiday.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            {'. '}Different hours that day?
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="secondary !min-h-9 text-sm" disabled={busy} onClick={() => setDay(holiday.date, [])}>
              Closed that day
            </button>
            <button
              className="secondary !min-h-9 text-sm"
              onClick={() => {
                setFirst(holiday.date)
                setLast(holiday.date)
                setOpen(true)
              }}
            >
              Different hours
            </button>
            <button
              className="text-xs font-semibold text-primary underline"
              onClick={() => {
                waveHoliday(restaurantId, holiday.date)
                setWaved([...waved, holiday.date])
              }}
            >
              Same as usual
            </button>
          </div>
        </div>
      )}
      {note ? (
        <>
          <p className="rounded-xl bg-[#fdf3dc] px-3 py-2 text-sm text-[#8a5a12] dark:bg-[#3a2a0c] dark:text-[#f0c36a]">
            <strong>🗓 {note}:</strong> {hoursToText(hours) || 'Closed'}
          </p>
          <p className="text-xs text-muted-foreground">Your usual hours come back by themselves the day after.</p>
          <button className="secondary" disabled={busy} onClick={end}>
            End now
          </button>
        </>
      ) : !open ? (
        <>
          <p className="text-xs text-muted-foreground">
            Holidays, summer, renovations… Set different hours for a day or a stretch of days, now or ahead. Your usual
            hours come back by themselves the day after. Crumbs reminds you two weeks before holidays.
          </p>
          <button className="secondary" onClick={() => setOpen(true)}>
            Set special hours
          </button>
        </>
      ) : (
        <>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={closed} onChange={(event) => setClosed(event.target.checked)} />
            Closed the whole time
          </label>
          {!closed && (
            <textarea
              className="field"
              rows={3}
              placeholder="e.g. Mon–Fri 11am–3pm; Sat 10am–2pm"
              aria-label="Special hours"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
          {!closed && text.trim() && (
            <p className="text-xs text-muted-foreground">
              {parsed ? `Reads as: ${hoursToText(parsed)}` : 'Couldn’t read those hours yet'}
            </p>
          )}
          <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              First day
              <input
                className="field"
                type="date"
                min={today}
                value={first || today}
                onChange={(event) => setFirst(event.target.value)}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1 text-sm">
              Last day
              <input
                className="field"
                type="date"
                min={first || today}
                value={last}
                onChange={(event) => setLast(event.target.value)}
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button className="secondary flex-1" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="primary flex-1" disabled={busy || !parsed || !last} onClick={save}>
              Save
            </button>
          </div>
        </>
      )}
    </section>
  )
}

// O4 (Round 94): "Same as usual" on a holiday reminder is remembered on this phone.
const waveKey = (restaurantId: string, day: string) => `crumbs-holiday-${restaurantId}-${day}`
export function holidayWaved(restaurantId: string, day: string) {
  try {
    return localStorage.getItem(waveKey(restaurantId, day)) === '1'
  } catch {
    return false
  }
}
export function waveHoliday(restaurantId: string, day: string) {
  try {
    localStorage.setItem(waveKey(restaurantId, day), '1')
  } catch {}
}

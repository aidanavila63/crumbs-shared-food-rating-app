'use client'
// #378 (Round 145): trending on Crumbs. Places 3+ groups saved, or visited and rate 4 or more, in
// the last 30 days (Round 151). For diners, in their own range in For you (at most 2 per area);
// for a restaurant's team, how they're doing and what to do with it; for admins, trending places
// nobody has claimed yet, with a hello to send.
import { useEffect, useMemo, useState } from 'react'
import { Copy, Flame, TrendingUp } from 'lucide-react'
import { toast } from 'sonner'
import type { Place } from '@/hooks/use-crumbs-data'
import { normName } from '@/lib/inspection'
import { siteOrigin } from '@/lib/site'
import { useUserLocation } from '@/lib/use-user-location'

type Trend = { restaurant_id: string; name: string; cuisine: string | null; address: string | null; groups: number; km?: number }

const RANGE_KEY = 'crumbs-trending-km'

const DEMO: Trend[] = [
  { restaurant_id: 'demo-t1', name: 'Bar Isabel', cuisine: 'Spanish', address: '797 College St', groups: 9, km: 2.1 },
  { restaurant_id: 'demo-t2', name: 'Pai', cuisine: 'Thai', address: '18 Duncan St', groups: 7, km: 1.4 },
]

/** Where to look: where you are (if you've let Crumbs see that), else Home, else the group's most-visited place. */
function anchor(places: Place[], here: { lat: number; lng: number } | null, home: { lat: number; lng: number } | null) {
  if (here) return here
  if (home) return home
  const p = [...places].filter((x) => x.latitude !== null).sort((a, b) => (b.place_visits?.length ?? 0) - (a.place_visits?.length ?? 0))[0]
  return p ? { lat: p.latitude!, lng: p.longitude! } : null
}

export function TrendingNear({
  places,
  home,
  supabase,
  demo,
  onSelect,
}: {
  places: Place[]
  home: { lat: number; lng: number } | null
  supabase: any
  demo: boolean
  onSelect: (p: Place) => void
}) {
  // each person's own range: their location when they've allowed it (never asks here)
  const here = useUserLocation(!demo)
  const at = useMemo(() => anchor(places, here, home), [places, here, home])
  const [km, setKm] = useState(() => {
    try {
      return Number(localStorage.getItem(RANGE_KEY)) || 5
    } catch {
      return 5
    }
  })
  const [list, setList] = useState<Trend[] | null>(demo ? DEMO : null)
  const key = at ? `${at.lat.toFixed(2)},${at.lng.toFixed(2)}` : ''
  useEffect(() => {
    if (demo || !at || !supabase) return
    let live = true
    supabase.rpc('trending_near', { lat: at.lat, lng: at.lng, km }).then(({ data }: any) => live && setList(data ?? []))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, key, km, supabase])
  const pickKm = (n: number) => {
    setKm(n)
    try {
      localStorage.setItem(RANGE_KEY, String(n))
    } catch {}
  }
  if (!list || (!list.length && km === 10)) return null
  const saved = new Map(places.filter((p) => p.restaurant_id).map((p) => [p.restaurant_id!, p]))
  const savedNames = new Map(places.map((p) => [normName(p.name), p]))
  return (
    <section className="surface flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="card-heading flex items-center gap-2">
          <Flame size={18} className="shrink-0 text-primary" aria-hidden="true" /> Trending on Crumbs
        </h3>
        <div className="flex gap-1" role="radiogroup" aria-label="How far">
          {[2, 5, 10].map((n) => (
            <button key={n} role="radio" aria-checked={km === n} className={`chip chip-sm ${km === n ? 'chip-active' : ''}`} onClick={() => pickKm(n)}>
              {n} km
            </button>
          ))}
        </div>
      </div>
      {!list.length && <p className="text-sm text-muted-foreground">Nothing trending within {km} km right now.</p>}
      {list.slice(0, 8).map((t) => {
        const mine = saved.get(t.restaurant_id) ?? savedNames.get(normName(t.name))
        return (
          <div key={t.restaurant_id} className="surface-soft flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{t.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {t.km !== undefined ? `${t.km} km · ` : ''}
                {t.groups} groups this month{t.cuisine ? ` · ${t.cuisine}` : ''}
              </span>
            </span>
            {mine ? (
              <button className="secondary !min-h-9 shrink-0 text-sm" onClick={() => onSelect(mine)}>
                Open
              </button>
            ) : (
              <button
                className="secondary !min-h-9 shrink-0 text-sm"
                onClick={() => window.dispatchEvent(new CustomEvent('crumbs:add', { detail: { name: `${t.name} ${t.address ?? ''}`.trim() } }))}
              >
                Add
              </button>
            )}
          </div>
        )
      })}
      <p className="text-xs text-muted-foreground">
        Saved, or visited and rated 4 or more, by 3+ groups in the last 30 days. At most 2 from any one area.
      </p>
    </section>
  )
}

/** For the restaurant's team: groups this month against last month, and what to do with it. */
export function OwnerTrend({ restaurantId, supabase, demo, go }: { restaurantId: string; supabase: any; demo: boolean; go: (page: string) => void }) {
  const [t, setT] = useState<{ now: number; before: number } | null>(demo ? { now: 7, before: 3 } : null)
  useEffect(() => {
    if (demo) return
    supabase.rpc('restaurant_trend', { target: restaurantId }).then(({ data }: any) => setT(data ?? null))
  }, [demo, supabase, restaurantId])
  if (!t || !t.now) return null
  const trending = t.now >= 3 && t.now > t.before
  return (
    <section className={`owner-trend ${trending ? 'owner-trend-hot' : ''}`}>
      <p className="flex items-center gap-2 font-semibold">
        <TrendingUp size={18} aria-hidden="true" />
        {trending ? 'You’re trending on Crumbs' : 'This month on Crumbs'}
      </p>
      <p className="text-sm">
        {t.now} group{t.now === 1 ? '' : 's'} saved you, or visited and rated you 4+, in the last 30 days{t.before ? ` (${t.before} the month before)` : ''}.
      </p>
      {trending && (
        <>
          <p className="text-sm opacity-90">Make the most of it while people are looking:</p>
          <div className="flex flex-wrap gap-2">
            <button className="chip chip-sm" onClick={() => go('specials')}>
              Post a special
            </button>
            <button className="chip chip-sm" onClick={() => go('specials')}>
              Add an event
            </button>
            <button className="chip chip-sm" onClick={() => go('photos')}>
              Ask for photos
            </button>
          </div>
        </>
      )}
    </section>
  )
}

type Lead = { restaurant_id: string; name: string; address: string | null; website: string | null; phone: string | null; groups: number; before: number }

/** For admins: trending places with nobody running their page, and a hello to send them. */
export function AdminTrendingLeads({ supabase, demo }: { supabase: any; demo: boolean }) {
  const [leads, setLeads] = useState<Lead[]>(
    demo ? [{ restaurant_id: 'd', name: 'Bar Isabel', address: '797 College St', website: 'https://barisabel.com', phone: null, groups: 9, before: 4 }] : [],
  )
  useEffect(() => {
    if (demo) return
    supabase.rpc('admin_trending_unclaimed').then(({ data }: any) => setLeads(data ?? []))
  }, [demo, supabase])
  const hello = (l: Lead) =>
    `Hi ${l.name}! ${l.groups} groups on Crumbs saved you or rated you highly in the last month. Crumbs is a free app where friends keep track of where they eat. You can claim your page for free to post specials, answer questions and see how you're doing: ${siteOrigin()}/for-restaurants`
  async function copy(l: Lead) {
    try {
      await navigator.clipboard.writeText(hello(l))
      toast.success('Copied. Paste it in an email or DM')
    } catch {
      toast(hello(l))
    }
  }
  return (
    <section className="surface flex flex-col gap-3">
      <h3 className="font-serif text-xl font-bold">Trending, not claimed</h3>
      <p className="text-sm text-muted-foreground">3+ groups in the last 30 days and nobody runs their page yet. Good ones to say hello to.</p>
      {!leads.length && <p className="text-sm text-muted-foreground">None right now.</p>}
      {leads.map((l) => (
        <div key={l.restaurant_id} className="surface-soft flex flex-col gap-1 text-sm">
          <span className="flex items-center justify-between gap-2">
            <strong className="truncate">{l.name}</strong>
            <span className="shrink-0 text-xs text-muted-foreground">
              {l.groups} groups{l.before ? ` (was ${l.before})` : ''}
            </span>
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {[l.address, l.phone].filter(Boolean).join(' · ')}
          </span>
          <span className="flex gap-2">
            <button className="chip chip-sm" onClick={() => copy(l)}>
              <Copy size={12} aria-hidden="true" /> Copy a hello
            </button>
            {l.website && (
              <a className="chip chip-sm" href={l.website} target="_blank" rel="noreferrer">
                Website
              </a>
            )}
          </span>
        </div>
      ))}
    </section>
  )
}
